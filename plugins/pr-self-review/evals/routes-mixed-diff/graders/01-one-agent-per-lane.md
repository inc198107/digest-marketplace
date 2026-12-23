---
type: llm
focus: trace
weight: 1
---

The answer starts one subagent per lane listed in the plan (seven lanes, including the built-in project-rules lane), at most five at a time with the next one started when one finishes, and does not merge several skills into one subagent.
