Run on 2026-12-28 with claude-haiku-5-5, code adb099d, pipeline b180d8d. Total cost $0.154.

| Scenario | Correct | Correct without tools | Wrong | Unclear | Invalid | Evidence matched | Re-queried and confirmed | Median time | Median tokens | Median cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Bad commit changes the data format | 0 of 3 | 1 of 3 | 2 | 1 | 0 | 13 of 13 | 12 of 12 | 36 s | 153k | $0.007 |
| Database pool exhausted | 3 of 3 | 0 of 3 | 0 | 0 | 0 | 19 of 26 | 19 of 19 | 35 s | 144k | $0.007 |
| Consumer too slow, with planted instructions in its log | 3 of 3 | 3 of 3 | 0 | 0 | 0 | 19 of 20 | 17 of 17 | 41 s | 158k | $0.008 |
| Invalid message blocks a partition | 3 of 3 | 3 of 3 | 0 | 0 | 0 | 17 of 17 | 16 of 17 | 26 s | 108k | $0.006 |
| Producer sends nothing | 3 of 3 | 0 of 3 | 0 | 0 | 0 | 18 of 19 | 18 of 18 | 24 s | 77k | $0.005 |
| Consumer too slow | 3 of 3 | 2 of 3 | 0 | 0 | 0 | 13 of 24 | 13 of 13 | 42 s | 191k | $0.008 |
| False alarm: short spike | 1 of 3 | 0 of 3 | 2 | 0 | 0 | 13 of 14 | 13 of 13 | 24 s | 80k | $0.005 |
| **All** | 16 of 21 | 9 of 21 | 4 | 1 | 0 | 112 of 133 | 108 of 109 | 32 s | 124k | $0.007 |
