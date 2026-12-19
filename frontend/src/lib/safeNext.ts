/** Where to go after sign-in. Only pages of this site: a link must not send people elsewhere. */
export function safeNext(next: string | null | undefined): string {
  const fallback = "/workspace";
  if (!next?.startsWith("/")) return fallback;
  try {
    const url = new URL(next, "https://this.site");
    return url.origin === "https://this.site" ? url.pathname + url.search + url.hash : fallback;
  } catch {
    return fallback;
  }
}
