# 7. Every evaluation run gets a fresh stack

**Decision:** Each attempt starts its own Compose project, runs normally for 330 seconds,
gets one fault, and is thrown away. Correctness is decided by comparing two names.
A PromQL query confirms that the fault was active, otherwise the attempt is invalid.

**Why:** In early manual runs the agent mixed the previous fault into its explanation.
A fault that did not take effect must not count as a mistake of the agent.

**Baseline:** One call to the same model with only the alert. It may not answer "unknown",
so it always guesses. That makes it a stronger opponent than one that may pass.

**Rule:** The agent's instructions were not changed after the first counted run. Changes to
the test setup and to the report format were made after pilots and are listed in `eval/`.

**Limit:** Three runs per scenario show tendencies, not reliable rates. A stack that is six
minutes old has little history, which makes comparing with "before" harder than in production.
