#!/bin/sh
# Deploys the producer from the branch `decimal-amounts`, which sends `amount` as
# text instead of `amountCents`. The consumer rejects every order from then on.
set -eu
cd "$(dirname "$0")/../.."
pipeline="${PIPELINE_DIR:-../probable-cause-sandbox}"
commit="$(git -C "$pipeline" rev-parse origin/decimal-amounts)"
git -C "$pipeline" archive "$commit" | docker build -q -t probable-cause-pipeline:decimal-amounts - >/dev/null
PRODUCER_IMAGE=probable-cause-pipeline:decimal-amounts PRODUCER_COMMIT="$commit" \
  docker compose up -d --no-deps --no-build producer
