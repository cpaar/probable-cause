Run on 2026-12-28 with claude-haiku-5-5, code d7db434, pipeline c2f67f9. Total cost $0.064.

| Scenario | Correct | Wrong | Unclear | Invalid | Evidence matched | Re-queried and confirmed | Median time | Median tokens | Median cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Invalid message blocks a partition | 3 of 3 | 0 | 0 | 0 | 10 of 13 | 9 of 9 | 28 s | 106k | $0.005 |
| Producer sends nothing | 3 of 3 | 0 | 0 | 0 | 16 of 16 | 16 of 16 | 33 s | 109k | $0.006 |
| Consumer too slow | 3 of 3 | 0 | 0 | 0 | 16 of 17 | 14 of 14 | 48 s | 225k | $0.010 |
| **All** | 9 of 9 | 0 | 0 | 0 | 42 of 46 | 39 of 39 | 33 s | 111k | $0.006 |
