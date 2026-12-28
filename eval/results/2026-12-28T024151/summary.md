Run on 2026-12-28 with claude-haiku-5-5, code 8ba6887, pipeline c2f67f9. Total cost $0.057.

| Scenario | Correct | Wrong | Unclear | Invalid | Evidence matched | Re-queried and confirmed | Median time | Median tokens | Median cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Invalid message blocks a partition | 3 of 3 | 0 | 0 | 0 | 14 of 15 | 14 of 14 | 30 s | 117k | $0.006 |
| Producer sends nothing | 3 of 3 | 0 | 0 | 0 | 17 of 17 | 14 of 14 | 30 s | 96k | $0.006 |
| Consumer too slow | 2 of 3 | 1 | 0 | 0 | 19 of 19 | 19 of 19 | 35 s | 143k | $0.007 |
| **All** | 8 of 9 | 1 | 0 | 0 | 50 of 51 | 47 of 47 | 31 s | 113k | $0.006 |
