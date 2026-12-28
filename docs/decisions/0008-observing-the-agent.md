# 8. The agent reports to the same Grafana it reads from

**Decision:** Traces go to Tempo and metrics to Prometheus, both over OTLP. Span names follow
the OpenTelemetry conventions for generative AI. Prompts and results are not put into spans.

**Why:** An agent that spends money and makes claims needs to be observable like any service.
Full tool results are in `data/runs/` already, and log lines may contain personal data.

**Limit:** The conventions are still in development and may change. The agent can see its own
metrics when it lists metric names. A production setup would separate the two.
