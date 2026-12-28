#!/bin/sh
# Slow consumer: the enrichment step takes 400 ms per order instead of 2 ms.
# Usage: scenarios/slow-consumer.sh start|stop
set -eu
cd "$(dirname "$0")/.."
case "${1:-}" in
  start) ms=400 ;;
  stop) ms=2 ;;
  *) echo "usage: $0 start|stop" >&2; exit 2 ;;
esac
docker compose exec -T consumer node -e "
  fetch('http://localhost:9100/settings', { method: 'PUT', body: JSON.stringify({ enrichMs: $ms }) })
    .then((r) => r.text()).then(console.log)"
