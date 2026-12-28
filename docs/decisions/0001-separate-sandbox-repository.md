# 1. The pipeline and its issues live in a separate repository

**Decision:** The demo pipeline, its commit history and the triage issues live in
`probable-cause-sandbox`. This repository holds the agent, the stack and the scenarios.

**Why:** The agent reads recent commits. In a single repository it could read the
scenarios and their expected causes, and the evaluation would be worthless.
The GitHub tokens also only need access to the sandbox.

**Alternatives:** One repository with the solutions hidden from the agent by path.
Rejected, because one overlooked commit message is enough to leak an answer.

**Cost:** Two repositories have to be cloned.
