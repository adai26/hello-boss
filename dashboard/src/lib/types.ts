// Mirror of director/src/types.ts (kept in sync manually for now;
// promote to a shared workspace package if it diverges).

export interface TaskScope {
  paths: string[]
  modules: string[]
  concepts: string[]
}

export type TaskStatus =
  | "declared"
  | "active"
  | "blocked"
  | "stale"
  | "done"
  | "cancelled"

export interface Directive {
  kind: "broadcast" | "context" | "approval" | "resume"
  urgency: "info" | "warning" | "halt"
  body: string
  issued_at: string
}

export interface Task {
  id: string
  developer: string
  intent: string
  scope: TaskScope
  est_duration_min: number
  blocks_others: boolean
  depends_on: string[]
  status: TaskStatus
  started_at: string
  last_heartbeat: string
  completed_at: string | null
  summary: string | null
  pending_directives: Directive[]
}

export interface Developer {
  name: string
  directory: string
}

export type EventKind =
  | "task.committed"
  | "task.updated"
  | "task.completed"
  | "broadcast.queued"

export interface TaskEvent {
  ts: string
  kind: EventKind
  task_id?: string
  developer?: string
  details?: {
    task?: Task
    summary?: string
    [k: string]: unknown
  }
}

export interface ActivitySignal {
  developer: string
  ts: string
}

export interface Snapshot {
  developers: Developer[]
  tasks: Task[]
  sessionToDeveloper: Record<string, string>
  lastActivity: Record<string, string>
  recent_events: TaskEvent[]
}

export type ConnectionState = "connecting" | "open" | "reconnecting" | "closed"
