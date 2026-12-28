# 3. The cause is picked from a closed list

**Decision:** The agent picks one cause from a fixed list and explains it in words.

**Why:** Comparing two names is exact. Scoring free text would need a person or a
second model, whose mistakes would end up in the published numbers.

**Alternatives:** Free text with a model as judge, as `grafana/o11y-bench` does for
its more open tasks.

**Cost:** The list hints at possible answers. To limit that, it contains causes no
scenario triggers, and the baseline without tools will get the same list.
