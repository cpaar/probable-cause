# Pilot runs, not counted

These six runs tested the evaluation itself. They are excluded from the results because the
fault was injected only 75 seconds after start-up. The start of the stack was still visible in
the rates and looked like growing traffic, which misled one run (`2026-12-28T021113/slow-consumer-2.json`).
Since then the pipeline runs normally for 330 seconds first. The agent's instructions were not changed.

One pilot run reached the step limit without a report. The reason is not known, because rejected
reports were not recorded yet.
