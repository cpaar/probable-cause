# Pilot runs, not counted

The first six runs tested the evaluation itself. They are excluded from the results because the
fault was injected only 75 seconds after start-up. The start of the stack was still visible in
the rates and looked like growing traffic, which misled one run (`2026-12-28T021113/slow-consumer-2.json`).
Since then the pipeline runs normally for 330 seconds first. The agent's instructions were not changed.

One pilot run reached the step limit without a report. The reason is not known, because rejected
reports were not recorded yet.

`2026-12-28T030722` tested the four scenarios added later. The burst of the false alarm was too
small to trigger the alert in that run and was enlarged. Reports were still subject to tight length
limits, which had made the model write 8 of 9 reports twice in the run before
(`results/2026-12-28T024151`). The limits were relaxed. The agent's instructions were not changed.
