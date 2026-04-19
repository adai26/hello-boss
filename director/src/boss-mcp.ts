import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { z } from "zod"
import { broadcastToTeam } from "./broadcast.js"
import type { State } from "./state.js"
import type { AppConfig } from "./types.js"

/**
 * Boss MCP server. Used by the team lead's own OpenCode session via
 * /mcp/boss. Two tools at Phase 1:
 *
 *   - list_active_agents — structured snapshot of every developer's status
 *   - broadcast(message, urgency) — fan out a system-reminder-wrapped message
 *     to every attributed team session
 */
export function buildBossMcpServer(state: State, config: AppConfig): McpServer {
  const server = new McpServer(
    { name: "hello-boss-boss", version: "0.1.0" },
    { capabilities: { tools: {} } },
  )

  server.tool(
    "list_active_agents",
    "Snapshot of every team developer the Director knows about: whether they currently have an active OpenCode session, what task (if any) they are working on, and when they were last active. Call this when the user asks for team status, who is online, or what someone is working on.",
    {},
    async () => {
      // Group attributed sessions by developer
      const sessionsByDev = new Map<string, string[]>()
      for (const [sid, dev] of state.sessionToDeveloper) {
        const list = sessionsByDev.get(dev) ?? []
        list.push(sid)
        sessionsByDev.set(dev, list)
      }

      // Most recent non-done task per developer
      const currentByDev = new Map<string, { id: string; intent: string; started_at: string }>()
      for (const t of state.tasks.values()) {
        if (t.status === "done" || t.status === "cancelled") continue
        const existing = currentByDev.get(t.developer)
        if (!existing || t.started_at > existing.started_at) {
          currentByDev.set(t.developer, { id: t.id, intent: t.intent, started_at: t.started_at })
        }
      }

      const agents = config.developers.map((d) => {
        const sessionIds = sessionsByDev.get(d.name) ?? []
        const lastActivity = state.lastActivity.get(d.name) ?? null
        const current = currentByDev.get(d.name) ?? null
        return {
          developer: d.name,
          directory: d.directory,
          known_session_ids: sessionIds,
          known_session_count: sessionIds.length,
          last_activity: lastActivity,
          current_task: current,
        }
      })

      console.log(
        `[${new Date().toISOString()}] [BOSS] list_active_agents → ${agents.length} agent(s)`,
      )
      return text({
        agents,
        total: agents.length,
        note:
          "`known_session_count > 0` means at least one OpenCode session has ever been attributed to that developer. To judge if they are *currently* online, look at `last_activity` — recent (last few minutes) means active.",
      })
    },
  )

  server.tool(
    "broadcast",
    "Send a team-wide broadcast to every active team agent's OpenCode session. The message arrives wrapped in <system-reminder> tags so receiving agents treat it as a legitimate operational signal (not as user input). Use this when the human boss needs all team agents to know something urgent.",
    {
      message: z
        .string()
        .min(1)
        .describe("The broadcast body, in plain language. Keep it short and action-oriented."),
      urgency: z
        .enum(["info", "warning", "halt"])
        .describe(
          "How urgent: 'info' = FYI only; 'warning' = address soon; 'halt' = stop current work immediately.",
        ),
    },
    async (args) => {
      const result = await broadcastToTeam(state, config, args.message, args.urgency)
      console.log(
        `[${new Date().toISOString()}] [BOSS] broadcast urgency=${args.urgency} → ${result.delivered}/${result.total_targets} delivered`,
      )
      return text(result)
    },
  )

  return server
}

function text(payload: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }] }
}
