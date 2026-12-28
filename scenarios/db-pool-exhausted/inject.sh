#!/bin/sh
# Rendering a report takes 30 s instead of 5 ms and holds a database connection
# meanwhile. A new report starts every 2 s, so the pool of 5 is soon used up.
set -eu
cd "$(dirname "$0")/../.."
docker compose exec -T consumer node -e "
  fetch('http://localhost:9100/settings', { method: 'PUT', body: JSON.stringify({ reportMs: 30000 }) })
    .then((r) => { if (!r.ok) process.exit(1) })"
