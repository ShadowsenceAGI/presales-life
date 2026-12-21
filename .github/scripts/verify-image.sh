#!/usr/bin/env bash
set -euo pipefail

# Docker can accept and reset a connection before nginx starts listening.
# Probe the actual published port before comparing files from the image.
tmp=$(mktemp -d)
container=
cleanup() {
  local result=$?
  if [[ -n "$container" ]]; then
    if (( result != 0 )); then docker logs --tail 60 "$container" >&2 || true; fi
    docker rm -f "$container" >/dev/null || true
  fi
  rm -f "$tmp/response" "$tmp/probe-error"
  rmdir "$tmp"
  exit "$result"
}
trap cleanup EXIT
container=$(docker run -d -p 127.0.0.1::80 "${1:?expected an image}")
address=$(docker port "$container" 80/tcp)
[[ "$address" =~ ^127\.0\.0\.1:[0-9]+$ ]]

fetch() {
  curl --noproxy '*' --connect-timeout 2 --max-time 5 --fail --silent --show-error \
    "http://$address/$1" -o "$tmp/response"
}
for attempt in {1..15}; do
  if fetch '' 2>"$tmp/probe-error"; then break; fi
  if [[ "$attempt" == 15 || "$(docker inspect -f '{{.State.Running}}' "$container")" != true ]]; then
    cat "$tmp/probe-error" >&2
    exit 1
  fi
  sleep 1
done
cmp "$tmp/response" index.html
echo "Game ready on attempt $attempt"
for file in index.html life.html source/star-rig.js assets/v17/chars/xingche-classic.png; do
  fetch "$file"
  cmp "$tmp/response" "$file"
  echo "Verified $file"
done
