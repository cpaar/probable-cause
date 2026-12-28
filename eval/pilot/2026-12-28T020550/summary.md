Run on 2026-12-28 with claude-haiku-5-5, code 351382d-dirty, pipeline c2f67f9. Total cost $0.027.

| Scenario | Correct | Wrong | Unclear | Invalid | Evidence matched | Re-queried and confirmed | Median time | Median tokens | Median cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Invalid message blocks a partition | 1 of 1 | 0 | 0 | 0 | 4 of 4 | 4 of 4 | 30 s | 113k | $0.006 |
| Producer sends nothing | 1 of 1 | 0 | 0 | 0 | 6 of 7 | 6 of 6 | 37 s | 150k | $0.007 |
| Consumer too slow | 0 of 1 | 0 | 1 | 0 | 0 of 0 | 0 of 0 | 66 s | 340k | $0.014 |
| **All** | 2 of 3 | 0 | 1 | 0 | 10 of 11 | 10 of 10 | 37 s | 150k | $0.007 |
