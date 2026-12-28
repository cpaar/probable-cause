# probable-cause

Evidence-based triage for data pipeline alerts: it takes a Grafana alert, investigates it
over MCP with read-only access, and files a GitHub issue with a cause backed by checked evidence.

> **Status: milestone 1, in progress.** One alert (consumer lag) and one fault (slow consumer) are
> wired up. The path from alert to issue works, but no investigation with a real model has been run
> yet, and there are no evaluation results.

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
scenarios/slow-consumer.sh start
scenarios/slow-consumer.sh stop
```

Every run is recorded in `data/runs/`, including all tool calls, tokens and cost.

## Evaluation

No results yet. Planned: six faults with a known cause, at least three runs each, compared with a
single model call that sees only the alert.

## Known limits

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
