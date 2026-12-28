# 4. Evidence is checked in code

**Decision:** Each piece of evidence names a tool result and a value or quote from it.
The service compares it with the recorded result. Items that do not match are left
out and counted. Without one verified item that supports it, a cause becomes `unknown`.

**Why:** A reader can only trust an automated issue if the numbers in it are real.

**Alternatives:** Trusting the model, or asking a second model to judge.

**Limit:** The check proves that a value was returned, not that it supports the
conclusion. The evaluation measures the conclusion.
