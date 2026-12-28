# probable-cause

Evidence-based triage for data pipeline alerts: it takes a Grafana alert, investigates it
over MCP with read-only access, and files a GitHub issue with a cause backed by checked evidence.

> **Status: milestone 1 of 3.** One alert (consumer lag) and one fault (slow consumer) work end to end
> with a real model. There is no evaluation yet, so nothing here says how often the agent is right.

See [an issue it filed](docs/example-issue.md), unedited.

## How it works

1. Grafana sends a signed webhook. Repeats of the same alert are ignored.
2. An agent forms hypotheses and tests them with metrics, logs and recent commits.
3. It stops when it has a report, or at a fixed limit for steps, time and cost.
4. The service compares every cited value with the recorded query result. A cause without
   verified evidence becomes "cause unclear".
5. The service, not the agent, files the issue.

## Run it

You need Docker, an Anthropic API key and two fine-grained GitHub tokens for a sandbox repository.
`.env.example` describes each value.

```bash
git clone https://github.com/cpaar/probable-cause
git clone https://github.com/cpaar/probable-cause-sandbox
cd probable-cause
cp .env.example .env   # then fill it in
docker compose up -d --build
```

Grafana runs at http://localhost:3000. Break the pipeline, wait for the alert, and look at the issues
of your sandbox repository:

```bash
scenarios/slow-consumer/inject.sh
```

`docker compose down -v` removes everything again, including the fault.

Every run is recorded in `data/runs/`, including all tool calls, tokens and cost.

## Evaluation

Not done yet. Planned: six faults with a known cause, at least three runs each, compared with a
single model call that sees only the alert.

Two manual runs of the slow-consumer fault with Claude Haiku 5.5 on 2026-12-28 show the order of magnitude,
not a hit rate. The instructions for citing evidence were changed between them:

| Run | Cause | Evidence that matched | Tool calls | Time | Cost |
| --- | --- | --- | --- | --- | --- |
| 1 | correct | 5 of 7 | 17 | 38 s | $0.009 |
| 2 | correct | 6 of 6 | 18 | 50 s | $0.011 |

## Known limits

- Only cited evidence is checked. The explanation around it can be wrong: in run 1 the agent wrote that a
  slowdown of under two minutes had lasted "over 10 minutes".
- Runs share one metrics history. In run 2 the agent mixed in the previous fault and dated the start too early.
  The evaluation needs a clean history for every run.
- This fault is an easy one, because the consumer logs the duration of each processing step.
- The evidence check proves that a cited value exists, not that it supports the conclusion.
- The agent picks from a closed list of causes, which makes the task easier than in real life.
- Links in the issues point to a Grafana on your own machine.
- The GitHub token that creates issues could also edit them. GitHub offers no narrower permission.

## Decisions

Short records with the alternatives are in [docs/decisions](docs/decisions).

## Related projects

This is a small demonstration, not a replacement for any of these:

- **Grafana Assistant** investigates alerts within Grafana Cloud.
- **[HolmesGPT](https://github.com/HolmesGPT/holmesgpt)** is a general SRE agent with many integrations, including Kafka.
- **[OpenSRE](https://github.com/Tracer-Cloud/opensre)** focuses on CI/CD reliability and also investigates production incidents.
- **[o11y-bench](https://github.com/grafana/o11y-bench)** benchmarks agents on observability tasks. Its approach of
  storing the truth as a query shaped the evaluation planned here. No code was taken from it.

What this project adds is narrow: reproducible faults in a data pipeline, and published hit rates, including bad ones.

## Development

```bash
npm install
npm test
npm run typecheck
```

## License

Apache-2.0
