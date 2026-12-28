# 5. A cheap model by default, and hard limits

**Decision:** Claude Haiku 5.5, at most 15 steps, 5 minutes and $0.05 per run, and
$1 per day. All of it is configurable. Runs are processed one at a time.

**Why:** This is a demo on a private budget. A limit per run does not protect against
an alert storm, so there is a daily limit and a queue as well. When a limit is
reached, an issue is still filed, so no alert gets lost.

**Alternatives:** Starting with a stronger model. Whether that is worth its price is
a question for the evaluation.

**Limit:** Cost is known only after a reply, so a run can exceed its limit by one step.
