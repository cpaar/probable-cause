# 2. The agent loop is the Anthropic SDK's Tool Runner

**Decision:** The loop comes from the SDK. Our code supplies the tools, the limits
and the check of the result.

**Why:** It is what we would use in production. It caps the number of requests,
can be aborted, and hands over control after every reply, which is where time and
cost limits are enforced.

**Alternatives:** A hand-written loop shows every line, but adds code that is not
the point of this project. An agent hosted by Anthropic would not reach a Grafana
on a laptop without extra work.

**Cost:** The Tool Runner is in beta, so the SDK version is pinned.
