"""Search worker: runs lead searches outside the web server (like Studio's worker).

The API only queues a search (search_runs.status = "queued"). This process
claims queued searches from MySQL (FOR UPDATE SKIP LOCKED, so several workers
never take the same one), runs the crawl, and keeps a lock lease alive with a
heartbeat. If a worker dies, recover_stale_runs() puts its search back in the
queue once, then marks it failed (credits are only charged on success).

It also runs Lead Watch: every minute it queues a check for each watch that is
due (storage.start_watch_run), and after a watch's search ends it records how
many new businesses were found (storage.finish_watch_run).

Run:  .venv/Scripts/python worker.py
Env:  WORKER_CONCURRENCY (default 2), WORKER_POLL_SECONDS (default 1.5)
On the VPS this runs as its own systemd unit with the network sandbox, the
same way Studio's worker does.
"""

from __future__ import annotations

import asyncio
import logging
import os
import signal
import socket
import time

from crawler import execute_crawl_run
from listings_store import check_release
from models import CreateRunRequest
from storage import (
    LOCK_SECONDS,
    claim_next_run,
    due_watch_ids,
    finish_watch_run,
    get_run_request_payload,
    heartbeat_run,
    purge_expired_cache,
    purge_expired_codes,
    recover_stale_runs,
    release_run,
    start_watch_run,
    update_run_progress,
    utc_now,
)

log = logging.getLogger("leads.worker")

CONCURRENCY = max(1, int(os.getenv("WORKER_CONCURRENCY", "2")))
POLL_SECONDS = float(os.getenv("WORKER_POLL_SECONDS", "1.5"))
HEARTBEAT_SECONDS = max(10, LOCK_SECONDS // 3)
WORKER_ID = f"{socket.gethostname()}:{os.getpid()}"
WATCH_POLL_SECONDS = float(os.getenv("WATCH_POLL_SECONDS", "60"))


def schedule_due_watches() -> int:
    started = 0
    for watch_id in due_watch_ids():
        run_id, reason = start_watch_run(watch_id)
        if run_id:
            started += 1
            log.info("lead watch %s queued search %s", watch_id, run_id)
        elif reason:
            log.info("lead watch %s skipped: %s", watch_id, reason)
    return started


async def _heartbeat(run_id: str) -> None:
    while True:
        await asyncio.sleep(HEARTBEAT_SECONDS)
        await asyncio.to_thread(heartbeat_run, run_id, WORKER_ID)


async def run_one(run_id: str) -> None:
    started = time.monotonic()
    beat = asyncio.create_task(_heartbeat(run_id))
    try:
        payload = await asyncio.to_thread(get_run_request_payload, run_id)
        if not payload:
            await asyncio.to_thread(
                update_run_progress,
                run_id,
                status="failed",
                progress_pct=100,
                current_stage="Stopped",
                error_message="Search settings were missing. Please start the search again.",
                completed_at=utc_now(),
            )
            return
        await execute_crawl_run(run_id, CreateRunRequest(**payload))
    except Exception:  # noqa: BLE001 - never let one search kill the worker
        log.exception("search %s crashed", run_id)
        await asyncio.to_thread(
            update_run_progress,
            run_id,
            status="failed",
            progress_pct=100,
            current_stage="Unexpected error",
            error_message="Something went wrong on our side. No credits were charged.",
            completed_at=utc_now(),
        )
    finally:
        beat.cancel()
        await asyncio.to_thread(release_run, run_id)
        try:
            await asyncio.to_thread(finish_watch_run, run_id)
        except Exception:  # noqa: BLE001
            log.exception("could not record Lead Watch result for %s", run_id)
        log.info("search %s finished in %.1fs", run_id, time.monotonic() - started)


async def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    log.info("worker %s started, concurrency %d", WORKER_ID, CONCURRENCY)
    stopping = asyncio.Event()
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGTERM, signal.SIGINT):
        try:
            loop.add_signal_handler(sig, stopping.set)
        except (NotImplementedError, RuntimeError):  # Windows: Ctrl+C raises KeyboardInterrupt instead
            pass

    running: set[asyncio.Task] = set()
    last_recover = 0.0
    last_purge = 0.0
    last_watch = 0.0
    last_release = -86400.0
    while not stopping.is_set():
        now = time.monotonic()
        if now - last_watch > WATCH_POLL_SECONDS:
            try:
                await asyncio.to_thread(schedule_due_watches)
            except Exception:  # noqa: BLE001 - a scheduler error must not stop searches
                log.exception("lead watch scheduler failed")
            last_watch = now
        if now - last_release > 86400:
            releases = asyncio.create_task(asyncio.to_thread(check_release))  # noqa: F841 - kept so it is not collected
            last_release = now
        if now - last_recover > 30:
            recovered = await asyncio.to_thread(recover_stale_runs)
            if recovered:
                log.warning("recovered %d interrupted searches", recovered)
            last_recover = now
        if now - last_purge > 3600:
            await asyncio.to_thread(purge_expired_cache)
            await asyncio.to_thread(purge_expired_codes)
            last_purge = now

        while len(running) < CONCURRENCY:
            run_id = await asyncio.to_thread(claim_next_run, WORKER_ID)
            if not run_id:
                break
            log.info("claimed search %s", run_id)
            task = asyncio.create_task(run_one(run_id))
            running.add(task)
            task.add_done_callback(running.discard)

        try:
            await asyncio.wait_for(stopping.wait(), timeout=POLL_SECONDS)
        except asyncio.TimeoutError:
            pass

    if running:
        log.info("stopping: waiting for %d running searches", len(running))
        await asyncio.wait(running, timeout=LOCK_SECONDS)
    log.info("worker stopped")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
