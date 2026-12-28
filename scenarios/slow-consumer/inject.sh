#!/bin/sh
# The enrichment step takes 400 ms per order instead of 2 ms.
set -eu
cd "$(dirname "$0")/../.."
docker compose exec -T consumer node -e "
  fetch('http://localhost:9100/settings', { method: 'PUT', body: JSON.stringify({ enrichMs: 400 }) })
    .then((r) => { if (!r.ok) process.exit(1) })"
