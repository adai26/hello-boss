import type { DashboardState } from "./sse"
import type { Task } from "./types"

/**
 * Two states only: an agent is either actively working on a committed task,
 * or simply online and available. Agents we haven't seen any SSE event from
 * within ONLINE_THRESHOLD_MS are not shown at all.
 *
 * We dropped the separate `idle` and `offline` categories because OpenCode
 * doesn't emit a definitive TUI-detached signal — both used the same
 * `lastActivity` heuristic, so the distinction was cosmetic and noisy.
 */
export type AgentState = "working" | "online"

export const ONLINE_THRESHOLD_MS = 30 * 60 * 1000 // 30 minutes

export interface AgentStatus {
  developer: string
  state: AgentState
  /** Active task being worked, if any */
  currentTask: Task | null
  /** ms since last activity; always defined for visible agents */
  idleForMs: number
}

/**
 * Compute status rows for every developer who is currently visible.
 * Agents with no recent SSE activity are filtered out entirely.
 */
export function deriveAgentStatuses(
  state: DashboardState,
  now: number = Date.now(),
): AgentStatus[] {
  // Build developer → most recent non-done task
  const currentTaskByDev = new Map<string, Task>()
  for (const t of state.tasks.values()) {
    if (t.status === "done" || t.status === "cancelled") continue
    const existing = currentTaskByDev.get(t.developer)
    if (!existing || t.started_at > existing.started_at) {
      currentTaskByDev.set(t.developer, t)
    }
  }

  const result: AgentStatus[] = []
  for (const d of state.developers) {
    const lastActivityIso = state.lastActivity[d.name]
    if (!lastActivityIso) continue
    const idleForMs = now - new Date(lastActivityIso).getTime()
    if (idleForMs >= ONLINE_THRESHOLD_MS) continue

    const current = currentTaskByDev.get(d.name) ?? null
    result.push({
      developer: d.name,
      state: current ? "working" : "online",
      currentTask: current,
      idleForMs,
    })
  }
  return result
}

/** Format an ms duration as a compact "30s" / "12m" / "3h" string. */
export function compactDuration(ms: number): string {
  if (ms < 10_000) return "just now"
  if (ms < 60_000) return `${Math.floor(ms / 1000)}s`
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)}m`
  if (ms < 86_400_000) return `${Math.floor(ms / 3_600_000)}h`
  return `${Math.floor(ms / 86_400_000)}d`
}
