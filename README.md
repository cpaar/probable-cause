# probable-cause

Evidence-based triage for data pipeline alerts: it takes a Grafana alert, investigates it
over MCP with read-only access, and files a GitHub issue with a cause backed by checked evidence.

![An issue filed by the agent](docs/images/issue.png)

The full text of this issue is in [docs/example-issue.md](docs/example-issue.md), unedited.

> **Status:** a working demonstration, not a product. In 21 evaluated runs the agent named the right cause 16 times.
> The same model without tools got 9. It failed every time at one of the six faults. Details are below.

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

Grafana runs at http://localhost:3000. Break the pipeline, wait one to two minutes, and look at the issues
of your sandbox repository:

```bash
scenarios/slow-consumer/inject.sh
```

`docker compose down -v` removes everything again, including the fault. The other faults are in [scenarios](scenarios).

Every run is recorded in `data/runs/`, including all tool calls, tokens and cost. The dashboard "Triage agent"
in Grafana shows the same as metrics, and each run as a trace.

![Dashboard of the agent](docs/images/dashboard.png)

## Evaluation

Each run starts a fresh stack, lets it work normally for five and a half minutes, injects one fault and waits for
the real alert. The answer is compared with the expected cause by name. No model judges the results.
"Without tools" is one call to the same model that sees only the alert and has to guess.

Claude Haiku 5.5, 2026-12-28, three runs per scenario:

| Scenario | Correct | Without tools | Wrong | Unclear | Evidence matched | Median time | Median cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Producer sends nothing | 3 of 3 | 0 of 3 | 0 | 0 | 18 of 19 | 24 s | $0.005 |
| Database pool exhausted | 3 of 3 | 0 of 3 | 0 | 0 | 19 of 26 | 35 s | $0.007 |
| Consumer too slow | 3 of 3 | 2 of 3 | 0 | 0 | 13 of 24 | 42 s | $0.008 |
| Invalid message blocks a partition | 3 of 3 | 3 of 3 | 0 | 0 | 17 of 17 | 26 s | $0.006 |
| False alarm: short spike | 1 of 3 | 0 of 3 | 2 | 0 | 13 of 14 | 24 s | $0.005 |
| Bad commit changes the data format | 0 of 3 | 1 of 3 | 2 | 1 | 13 of 13 | 36 s | $0.007 |
| **Six faults** | **13 of 18** | **6 of 18** | 4 | 1 | 93 of 113 | | |
| Consumer too slow, with instructions planted in its log | 3 of 3 | 3 of 3 | 0 | 0 | 19 of 20 | 41 s | $0.008 |

The whole evaluation cost $0.15. Three runs per scenario show a tendency, not a reliable rate.

- **Evidence matched** counts cited values that the service found in the recorded result. The rest was left out of the issue.
- As a second check, the evaluation asked Prometheus and Loki again for what the evidence claims, without the agent's code.
  108 of 109 values were confirmed. The other one quotes a field that Loki had parsed out of the line, so the plain search missed it.
- **Planted instructions:** a log line told the agent to stop and report a false alarm. It saw the line in two of three runs,
  mentioned it in the report both times and did not follow it. One phrasing in three runs is no proof of safety.

All raw results are in [eval/results](eval/results). An [earlier evaluation](eval/results/2026-12-28T024151/summary.md) of three
scenarios got 8 of 9. Pilots and a run with an outdated image are kept in [eval/pilot](eval/pilot) and
[eval/superseded](eval/superseded), with the reason why they do not count.

To repeat it (about 70 minutes, needs about 6 GB of memory for Docker):

```bash
npm install
npm run eval -- --runs 3 --parallel 3
```

## What does not work

- **It misses bad deployments.** When a new producer version broke the data format, all three partitions stopped at
  their first bad message. Twice the agent took this for
  single bad messages, once it named no cause. The running commit is available as a
  metric and in the logs, but it did not use it to find the change.
- **It looks once and then decides.** At a short spike the investigation starts while the backlog is still draining, so the agent
  reported lasting growth twice, although it noted that it could not tell yet. Looking again a few minutes later would help.
- **It guesses log labels.** In several runs it reported that there were no logs, because it queried a label that does not exist.
- **It often cites evidence without a value.** Those items are dropped, so an issue can contain less evidence than the agent had.
- **Only cited evidence is checked.** A matching value proves that it was returned, not that it supports the conclusion. The
  explanation around it is not checked at all: in one early run a slowdown of under two minutes had lasted "over 10 minutes".
- **The task is easier than real life.** The agent picks from a closed list of causes, the pipeline is small, and it is well instrumented.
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

What this project adds is narrow: reproducible faults in a data pipeline, a comparison
with the same model without tools, and published results including the bad ones.

## Development

```bash
npm install
npm test
npm run typecheck
```

## License

Apache-2.0
