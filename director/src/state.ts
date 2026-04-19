import { EventEmitter } from "node:events"
import type { Task, TaskEvent } from "./types.js"

export class State {
  readonly tasks = new Map<string, Task>()
  readonly events: TaskEvent[] = []
  // sessionID → developer (populated from OpenCode SSE — see opencode-ingest.ts)
  readonly sessionToDeveloper = new Map<string, string>()
  // developer → ISO timestamp of most recent activity from any of their sessions
  readonly lastActivity = new Map<string, string>()
  // sessionID → ISO timestamp of most recent SSE event for that session
  readonly sessionLastActivity = new Map<string, string>()
  readonly emitter = new EventEmitter()

  touchSessionActivity(sessionID: string): void {
    this.sessionLastActivity.set(sessionID, new Date().toISOString())
  }

  /**
   * Update activity tracking for a developer. Emits an `activity` event
   * to subscribers, throttled so we don't flood the dashboard SSE with
   * hundreds of events per second during busy turns.
   */
  #lastActivityEmitAt = new Map<string, number>()
  touchActivity(developer: string): void {
    const nowIso = new Date().toISOString()
    this.lastActivity.set(developer, nowIso)

    const nowMs = Date.now()
    const last = this.#lastActivityEmitAt.get(developer) ?? 0
    if (nowMs - last < 3000) return
    this.#lastActivityEmitAt.set(developer, nowMs)
    this.emitter.emit("activity", { developer, ts: nowIso })
  }

  subscribeActivity(handler: (a: { developer: string; ts: string }) => void): () => void {
    this.emitter.on("activity", handler)
    return () => this.emitter.off("activity", handler)
  }

  upsertTask(task: Task): void {
    this.tasks.set(task.id, task)
    this.emit({ ts: new Date().toISOString(), kind: "task.updated", task_id: task.id, developer: task.developer, details: { task } })
  }

  addTask(task: Task): void {
    this.tasks.set(task.id, task)
    this.emit({ ts: new Date().toISOString(), kind: "task.committed", task_id: task.id, developer: task.developer, details: { task } })
  }

  completeTask(taskId: string, summary: string): Task | undefined {
    const t = this.tasks.get(taskId)
    if (!t) return undefined
    t.status = "done"
    t.summary = summary
    t.completed_at = new Date().toISOString()
    this.emit({ ts: new Date().toISOString(), kind: "task.completed", task_id: taskId, developer: t.developer, details: { task: t } })
    return t
  }

  activeTasks(): Task[] {
    return [...this.tasks.values()].filter(
      (t) => t.status === "declared" || t.status === "active",
    )
  }

  emit(event: TaskEvent): void {
    this.events.push(event)
    if (this.events.length > 5000) this.events.shift()
    this.emitter.emit("event", event)
  }

  subscribe(handler: (e: TaskEvent) => void): () => void {
    this.emitter.on("event", handler)
    return () => this.emitter.off("event", handler)
  }
}
