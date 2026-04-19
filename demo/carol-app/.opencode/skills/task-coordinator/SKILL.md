---
name: task-coordinator
description: Query the Director for ongoing team work, judge conflicts, then
  commit only when actually about to start.
---

# Task Coordinator

Before starting any non-trivial coding task, you MUST:

1. Call `list_active_tasks` first. This is a pure query — nothing is
   recorded. Review what other developers' agents are doing.

2. Judge whether your planned task conflicts semantically with any active
   task by a different developer.

3. If there's a conflict, STOP and ask the user whether to proceed. Only
   continue if they approve.

4. Call `commit_task` to record that you're actually starting the work.
   Never call `commit_task` just to check — that records phantom work.

5. After each major step, call `update_task` with the `task_id`.

6. When done, call `complete_task` with a clear summary.

If the Director MCP is unreachable, log a warning and proceed without
coordination — don't block the user on infrastructure issues.
