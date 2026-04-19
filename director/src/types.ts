import { z } from "zod"

export const TaskScopeSchema = z.object({
  paths: z.array(z.string()),
  modules: z.array(z.string()),
  concepts: z.array(z.string()),
})
export type TaskScope = z.infer<typeof TaskScopeSchema>

export const DeclareTaskInputSchema = z.object({
  intent: z.string(),
  scope: TaskScopeSchema,
  est_duration_min: z.number(),
  blocks_others: z.boolean().optional(),
  depends_on: z.array(z.string()).optional(),
})
export type DeclareTaskInput = z.infer<typeof DeclareTaskInputSchema>

export const ConflictLevelSchema = z.enum(["none", "advisory", "blocking"])
export type ConflictLevel = z.infer<typeof ConflictLevelSchema>

export const RecommendedActionSchema = z.enum([
  "proceed",
  "defer",
  "coordinate",
  "split",
  "handoff",
])
export type RecommendedAction = z.infer<typeof RecommendedActionSchema>

export const OverlappingTaskSchema = z.object({
  task_id: z.string(),
  overlap_reason: z.string(),
  overlap_score: z.number(),
})
export type OverlappingTask = z.infer<typeof OverlappingTaskSchema>

export const ConflictCheckResultSchema = z.object({
  conflict_level: ConflictLevelSchema,
  overlapping_tasks: z.array(OverlappingTaskSchema),
  recommended_action: RecommendedActionSchema,
  reasoning: z.string(),
  suggested_alternative: z.string().nullable(),
})
export type ConflictCheckResult = z.infer<typeof ConflictCheckResultSchema>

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

export interface TaskEvent {
  ts: string
  kind:
    | "task.committed"
    | "task.updated"
    | "task.completed"
    | "broadcast.queued"
  task_id?: string
  developer?: string
  details?: unknown
}

export interface Developer {
  name: string
  directory: string
}

export interface OpencodeConfig {
  url: string
  password?: string
}

export interface DirectorListenerConfig {
  mcp_port: number
  hostname: string
}

export interface AppConfig {
  opencode: OpencodeConfig
  director: DirectorListenerConfig
  developers: Developer[]
}
