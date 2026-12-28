#!/bin/sh
# The producer keeps running but sends no more orders.
set -eu
cd "$(dirname "$0")/../.."
docker compose exec -T producer node -e "
  fetch('http://localhost:9100/settings', { method: 'PUT', body: JSON.stringify({ messagesPerSecond: 0 }) })
    .then((r) => { if (!r.ok) process.exit(1) })"
