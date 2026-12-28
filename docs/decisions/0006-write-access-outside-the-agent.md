# 6. The agent cannot write

**Decision:** The agent gets an allowlist of read tools. The service files the issue
itself, through a second GitHub MCP server with a second token.

**Why:** Logs, alert texts and commit messages can contain instructions. If the agent
follows one, the damage is limited to the text of one issue, which is escaped before
it is filed.

**Limit:** GitHub has no permission for creating issues only. The token could also edit
them. Our code only ever creates.
