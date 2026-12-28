<!-- Unedited copy of an issue the agent filed on 2026-12-28. -->

# [triage] Consumer lag high: slow_processing

## Assessment

**Most likely cause: `slow_processing`** (confidence: medium)

Producer output stayed at about 19 messages/s, so input did not grow. Consumption dropped to about 2.5/s around 01:31 and again around 01:41, and lag rose to 1750. Consumer logs show the enrich stage rising from about 2 ms to about 400 ms per message from 01:30:14, while the store stage stayed fast. DB pool showed 0 in use and 0 waiting, and there was one group member, so the problem is in the consumer's enrich work. The cause of the enrich slowdown is not confirmed.

_Only the items under Evidence were compared with the query results. All other text is the agent's own wording._

## What is affected

- Alert: Consumer lag high
- Firing since: 2026-12-28T01:43:30Z
- Affected: Consumer group order-writer, topic orders, pipeline=orders
- Problem began, according to the agent: 2026-12-28T01:30:00Z

## Evidence

**Producer throughput on topic orders stayed steady at about 19 messages/s.** (context)

```
query_prometheus: sum(rate(kafka_topic_partition_current_offset{topic="orders"}[1m]))
value: 19.272727272727273
```

Queried at 2026-12-28T01:43:52.538Z · [Open in Grafana](http://localhost:3000/explore?schemaVersion=1&orgId=1&panes=%7B%22a%22%3A%7B%22datasource%22%3A%22prometheus%22%2C%22queries%22%3A%5B%7B%22refId%22%3A%22A%22%2C%22expr%22%3A%22sum%28rate%28kafka_topic_partition_current_offset%7Btopic%3D%5C%22orders%5C%22%7D%5B1m%5D%29%29%22%2C%22datasource%22%3A%7B%22type%22%3A%22prometheus%22%2C%22uid%22%3A%22prometheus%22%7D%7D%5D%2C%22range%22%3A%7B%22from%22%3A%221798421310000%22%2C%22to%22%3A%221798422232538%22%7D%7D%7D)

**Consumer throughput dropped to about 2.49 messages/s at 01:31.**

```
query_prometheus: sum(rate(kafka_consumergroup_current_offset{topic="orders"}[1m]))
value: 2.4908638024763188
```

Queried at 2026-12-28T01:43:52.538Z · [Open in Grafana](http://localhost:3000/explore?schemaVersion=1&orgId=1&panes=%7B%22a%22%3A%7B%22datasource%22%3A%22prometheus%22%2C%22queries%22%3A%5B%7B%22refId%22%3A%22A%22%2C%22expr%22%3A%22sum%28rate%28kafka_consumergroup_current_offset%7Btopic%3D%5C%22orders%5C%22%7D%5B1m%5D%29%29%22%2C%22datasource%22%3A%7B%22type%22%3A%22prometheus%22%2C%22uid%22%3A%22prometheus%22%7D%7D%5D%2C%22range%22%3A%7B%22from%22%3A%221798421310000%22%2C%22to%22%3A%221798422232538%22%7D%7D%7D)

**Total order-writer lag reached 1750 during the second slowdown.**

```
query_prometheus: sum(kafka_consumergroup_lag{topic="orders"})
value: 1750
```

Queried at 2026-12-28T01:43:49.409Z · [Open in Grafana](http://localhost:3000/explore?schemaVersion=1&orgId=1&panes=%7B%22a%22%3A%7B%22datasource%22%3A%22prometheus%22%2C%22queries%22%3A%5B%7B%22refId%22%3A%22A%22%2C%22expr%22%3A%22sum%28kafka_consumergroup_lag%7Btopic%3D%5C%22orders%5C%22%7D%29%22%2C%22datasource%22%3A%7B%22type%22%3A%22prometheus%22%2C%22uid%22%3A%22prometheus%22%7D%7D%5D%2C%22range%22%3A%7B%22from%22%3A%221798421310000%22%2C%22to%22%3A%221798422229409%22%7D%7D%7D)

**Consumer log shows enrich latency at 400 ms while the store step stayed fast.**

```
query_loki_logs: {service_name="consumer"}
"avgEnrichMs":400,"avgStoreMs":2
```

Queried at 2026-12-28T01:43:57.977Z · [Open in Grafana](http://localhost:3000/explore?schemaVersion=1&orgId=1&panes=%7B%22a%22%3A%7B%22datasource%22%3A%22loki%22%2C%22queries%22%3A%5B%7B%22refId%22%3A%22A%22%2C%22expr%22%3A%22%7Bservice_name%3D%5C%22consumer%5C%22%7D%22%2C%22datasource%22%3A%7B%22type%22%3A%22loki%22%2C%22uid%22%3A%22loki%22%7D%7D%5D%2C%22range%22%3A%7B%22from%22%3A%221798421310000%22%2C%22to%22%3A%221798422237977%22%7D%7D%7D)

**Average enrich duration per message rose to about 0.40 seconds during slow periods.**

```
query_prometheus: rate(order_stage_duration_seconds_sum{stage="enrich"}[1m]) / rate(order_stage_duration_seconds_count{stage="enrich"}[1m])
value: 0.4005566573602956
```

Queried at 2026-12-28T01:44:02.071Z · [Open in Grafana](http://localhost:3000/explore?schemaVersion=1&orgId=1&panes=%7B%22a%22%3A%7B%22datasource%22%3A%22prometheus%22%2C%22queries%22%3A%5B%7B%22refId%22%3A%22A%22%2C%22expr%22%3A%22rate%28order_stage_duration_seconds_sum%7Bstage%3D%5C%22enrich%5C%22%7D%5B1m%5D%29+%2F+rate%28order_stage_duration_seconds_count%7Bstage%3D%5C%22enrich%5C%22%7D%5B1m%5D%29%22%2C%22datasource%22%3A%7B%22type%22%3A%22prometheus%22%2C%22uid%22%3A%22prometheus%22%7D%7D%5D%2C%22range%22%3A%7B%22from%22%3A%221798421310000%22%2C%22to%22%3A%221798422242071%22%7D%7D%7D)

**DB pool showed 0 connections in use and 0 waiting.** (context)

```
query_prometheus: {__name__=~"order.*|.*writer.*|db_.*|pg_.*"}
value: 0
```

Queried at 2026-12-28T01:43:55.101Z · [Open in Grafana](http://localhost:3000/explore?schemaVersion=1&orgId=1&panes=%7B%22a%22%3A%7B%22datasource%22%3A%22prometheus%22%2C%22queries%22%3A%5B%7B%22refId%22%3A%22A%22%2C%22expr%22%3A%22%7B__name__%3D%7E%5C%22order.*%7C.*writer.*%7Cdb_.*%7Cpg_.*%5C%22%7D%22%2C%22datasource%22%3A%7B%22type%22%3A%22prometheus%22%2C%22uid%22%3A%22prometheus%22%7D%7D%5D%2C%22range%22%3A%7B%22from%22%3A%221798421310000%22%2C%22to%22%3A%221798422235101%22%7D%7D%7D)

## Rejected hypotheses

- **traffic\_increase**: Producer output stayed at about 19 messages/s.
- **db\_pool\_exhausted**: No connections were in use or waiting; the store stage stayed fast.
- **consumer\_down**: Membership stayed at 1 and consumption continued.
- **producer\_stopped**: Producer offsets kept advancing.
- **transient\_spike**: Slow periods recurred and lag was still high at 01:43.
- **breaking\_change**: Commit timing does not line up with the consumer start and no format change was seen.

## Suggested next step

Profile the enrich step to find what it calls and why it takes about 400 ms in some batches.

---

_Filed by probable-cause, an automated read-only triage agent. Check before acting. Run `20261228014340-4b3499fa`, claude-haiku-5-5, 11 steps, 18 tool calls, 50 s, $0.0114._
