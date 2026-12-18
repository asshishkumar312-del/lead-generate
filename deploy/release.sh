#!/bin/bash
# Builds the committed code on this PC and releases it to the VPS.
#   bash deploy/release.sh      needs the "tcvps" SSH host in ~/.ssh/config
# Builds in its own git worktree (../lead-generate-release), so local .env
# files and the dev server are never involved.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ -z "$(git status --porcelain)" ]] || { echo "Commit your changes first."; exit 1; }
sha=$(git rev-parse HEAD)
version=$(date -u +%Y%m%d-%H%M)-${sha:0:9}
build=../lead-generate-release
[[ -e "$build/.git" ]] || git worktree add --detach "$build" "$sha"
git -C "$build" checkout --quiet --detach "$sha"
git -C "$build" clean -fdxq -e node_modules
(
  cd "$build/frontend"
  npm ci --no-audit --no-fund --loglevel=error
  export BUILD_STANDALONE=1 NEXT_PUBLIC_API_BASE="" NEXT_TELEMETRY_DISABLED=1
  export NEXT_PUBLIC_SITE_URL=https://leads.toolyconvert.com
  npm run build
)
out="$build/out"; mkdir -p "$out/web"
server=$(find "$build/frontend/.next/standalone" -name server.js -not -path '*/node_modules/*' | head -1)
cp -r "$(dirname "$server")/." "$out/web/"
cp -r "$build/frontend/.next/static" "$out/web/.next/static"
if [[ -d "$build/frontend/public" ]]; then cp -r "$build/frontend/public" "$out/web/"; fi
if grep -rqE "(localhost|127\.0\.0\.1):8160" "$out/web/.next/static"; then echo "local API address in the build"; exit 1; fi
echo "$version" >"$out/VERSION"
tar -czf "$build/$version.tar.gz" -C "$out" VERSION web -C "$(cd "$build" && pwd)" --exclude=backend/tests backend
scp -q "$build/$version.tar.gz" tcvps:/srv/toolyconvert-leads/incoming/
ssh tcvps "/srv/toolyconvert-leads/bin/activate-release $version"
