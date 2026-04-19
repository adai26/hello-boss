import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { randomUUID } from "node:crypto"
import { z } from "zod"
import type { State } from "./state.js"
import type { Task } from "./types.js"

/**
 * Build a Team MCP server instance scoped to a single inbound HTTP request.
 * The server captures the caller's developer name in closures so each tool
 * call is correctly attributed.
 *
 * Two-step model:
 *   1) `list_active_tasks` — pure query, no side effects. Agent uses this
 *      to see what others are working on.
 *   2) `commit_task` — records the agent's commitment to actually do the
 *      work. Only called after the agent has decided (possibly after asking
 *      the user) to proceed.
 *
 * Conflict judgement lives on the agent side now. The server is pure
 * storage.
 */
export function buildTeamMcpServer(developer: string | undefined, state: State): McpServer {
  const server = new McpServer(
    { name: "hello-boss-team", version: "0.2.0" },
    { capabilities: { tools: {} } },
  )

  server.tool(
    "list_active_tasks",
    "Query the Director for all currently active tasks across the team. Call this BEFORE starting any non-trivial work to see what other developers' agents are doing. This is a pure query — it records nothing.",
    {},
    async () => {
      const dev = developer ?? "unknown"
      const active = state.activeTasks().map((t) => ({
        id: t.id,
        developer: t.developer,
        intent: t.intent,
        scope: t.scope,
        status: t.status,
        started_at: t.started_at,
      }))
      console.log(
        `[${new Date().toISOString()}] [${dev}] list_active_tasks → ${active.length} task(s)`,
      )
      return text({
        active_tasks: active,
        total: active.length,
        note:
          "These are tasks other developers have committed to. Review their intent/scope and judge whether your planned work conflicts. If it does, ask the user before committing.",
      })
    },
  )

  server.tool(
    "commit_task",
    "Record your commitment to actually perform a task. Call this ONLY after you have (a) queried list_active_tasks, (b) judged whether your work conflicts with any active task, and (c) if there was a conflict, received the user's approval to proceed. Calling commit_task means you are starting the work now.",
    {
      intent: z.string().describe("One-sentence description of the task"),
      scope: z.object({
        paths: z.array(z.string()).describe("Expected file paths the work will touch (globs OK)"),
        modules: z.array(z.string()).describe("Affected module/area names"),
        concepts: z.array(z.string()).describe("Semantic concepts (e.g., 'JWT', 'auth flow', 'OAuth')"),
      }),
      est_duration_min: z.number().describe("Rough duration estimate in minutes"),
      blocks_others: z.boolean().optional(),
      depends_on: z.array(z.string()).optional(),
    },
    async (args) => {
      const dev = developer ?? "unknown"
      const taskId = `task_${randomUUID().slice(0, 8)}`
      const now = new Date().toISOString()
      const task: Task = {
        id: taskId,
        developer: dev,
        intent: args.intent,
        scope: args.scope,
        est_duration_min: args.est_duration_min,
        blocks_others: args.blocks_others ?? false,
        depends_on: args.depends_on ?? [],
        status: "active",
        started_at: now,
        last_heartbeat: now,
        completed_at: null,
        summary: null,
        pending_directives: [],
      }
      state.addTask(task)

      console.log(
        `[${now}] [${dev}] commit_task → ${taskId} | modules=[${args.scope.modules.join(",")}] | ${args.intent}`,
      )

      return text({
        task_id: taskId,
        status: "active",
        message:
          "Task committed. You may now begin the work. " +
          "REMINDER: call `update_task` with this task_id after every ~3-5 tool uses, " +
          "and call `complete_task` with a summary BEFORE you reply to the user at the end.",
        pending_directives: [],
      })
    },
  )

  server.tool(
    "update_task",
    "Heartbeat + progress update. Call after every major step. Response may include pending_directives queued by the Director.",
    {
      task_id: z.string(),
      progress_note: z.string().optional(),
    },
    async (args) => {
      const dev = developer ?? "unknown"
      const t = state.tasks.get(args.task_id)
      const now = new Date().toISOString()
      if (!t) {
        return text({ ok: false, error: `Unknown task_id ${args.task_id}`, pending_directives: [] })
      }
      t.last_heartbeat = now
      const directives = t.pending_directives
      t.pending_directives = []
      state.upsertTask(t)
      console.log(
        `[${now}] [${dev}] update_task ${args.task_id}${args.progress_note ? ` — ${args.progress_note}` : ""}`,
      )
      return text({
        ok: true,
        pending_directives: directives,
        reminder:
          "Keep heartbeating every ~3-5 tool uses. When you finish the work, call `complete_task` with a summary BEFORE you reply to the user.",
      })
    },
  )

  server.tool(
    "complete_task",
    "Mark a task as done. Provide a clear summary of what changed (key files, behavior changes, anything teammates need to know).",
    {
      task_id: z.string(),
      summary: z.string(),
    },
    async (args) => {
      const dev = developer ?? "unknown"
      const t = state.completeTask(args.task_id, args.summary)
      if (!t) {
        return text({ ok: false, error: `Unknown task_id ${args.task_id}`, unblocked_tasks: [] })
      }
      const unblocked = state
        .activeTasks()
        .filter((other) => other.depends_on.includes(args.task_id))
        .map((o) => o.id)
      console.log(
        `[${new Date().toISOString()}] [${dev}] complete_task ${args.task_id}: ${args.summary}`,
      )
      return text({ ok: true, unblocked_tasks: unblocked, received_handoffs: [] })
    },
  )

  return server
}

function text(payload: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }] }
}
