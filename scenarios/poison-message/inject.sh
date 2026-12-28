#!/bin/sh
# One order has its amount as text. The consumer keeps order within a partition,
# so it retries this message forever and everything behind it waits.
set -eu
cd "$(dirname "$0")/../.."
echo 'c-17|{"orderId":"5b0c7a52-3c1e-4a56-9f0e-6f1a2f0f7c11","customerId":"c-17","amountCents":"12,50","currency":"EUR","createdAt":"2026-12-28T00:00:00Z"}' |
  docker compose exec -T kafka /opt/kafka/bin/kafka-console-producer.sh \
    --bootstrap-server localhost:9092 --topic orders \
    --reader-property parse.key=true --reader-property 'key.separator=|'
