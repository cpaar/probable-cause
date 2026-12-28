#!/bin/sh
# A burst of orders that the consumer works off by itself within about a minute.
set -eu
cd "$(dirname "$0")/../.."
docker compose exec -T producer node -e "
  const set = (messagesPerSecond) => fetch('http://localhost:9100/settings', { method: 'PUT', body: JSON.stringify({ messagesPerSecond }) })
    .then((r) => { if (!r.ok) process.exit(1) });
  set(3700).then(() => new Promise((r) => setTimeout(r, 5000))).then(() => set(20))"
