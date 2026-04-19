import type { DashboardState } from "./sse"
import type { Task } from "./types"

export type AgentState = "working" | "idle" | "offline"

export interface AgentStatus {
  developer: string
  state: AgentState
  /** Active task being worked, if any */
  currentTask: Task | null
  /** ms since last activity; undefined if never active */
  idleForMs: number | undefined
  /** Does the dev have any attributed OpenCode session? */
  hasSession: boolean
}

/**
 * Compute a status row for every known developer.
 * The roster comes from the Director's config, so developers with no
 * session / no task still render as an `offline` card.
 */
export function deriveAgentStatuses(
  state: DashboardState,
  now: number = Date.now(),
): AgentStatus[] {
  // Build developer → sessions reverse map
  const sessionsByDev = new Map<string, string[]>()
  for (const [sid, dev] of Object.entries(state.sessionToDeveloper)) {
    const list = sessionsByDev.get(dev) ?? []
    list.push(sid)
    sessionsByDev.set(dev, list)
  }

  // Build developer → most recent non-done task
  const currentTaskByDev = new Map<string, Task>()
  for (const t of state.tasks.values()) {
    if (t.status === "done" || t.status === "cancelled") continue
    const existing = currentTaskByDev.get(t.developer)
    if (!existing || t.started_at > existing.started_at) {
      currentTaskByDev.set(t.developer, t)
    }
  }

  return state.developers.map((d) => {
    const current = currentTaskByDev.get(d.name) ?? null
    const sessions = sessionsByDev.get(d.name) ?? []
    const lastActivityIso = state.lastActivity[d.name]
    const idleForMs = lastActivityIso ? now - new Date(lastActivityIso).getTime() : undefined

    let agentState: AgentState
    if (current) {
      agentState = "working"
    } else if (sessions.length > 0) {
      agentState = "idle"
    } else {
      agentState = "offline"
    }

    return {
      developer: d.name,
      state: agentState,
      currentTask: current,
      idleForMs,
      hasSession: sessions.length > 0,
    }
  })
}

/** Format an ms duration as a compact "30s" / "12m" / "3h" string. */
export function compactDuration(ms: number): string {
  if (ms < 10_000) return "just now"
  if (ms < 60_000) return `${Math.floor(ms / 1000)}s`
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)}m`
  if (ms < 86_400_000) return `${Math.floor(ms / 3_600_000)}h`
  return `${Math.floor(ms / 86_400_000)}d`
}
