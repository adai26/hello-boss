import { devTextClass } from "../lib/format"
import type { Task } from "../lib/types"

interface Props {
  task: Task
  onClick?: (t: Task) => void
}

function shortLabel(task: Task): string {
  const first = (arr: string[]) => arr.find((s) => s.trim().length > 0)
  const m = first(task.scope.modules)
  if (m) return titleCase(m)
  const c = first(task.scope.concepts)
  if (c) return titleCase(c)
  const intent = task.intent.trim()
  return intent.length > 30 ? intent.slice(0, 30) + "…" : intent
}

function titleCase(s: string): string {
  if (s.length === 0) return s
  return s[0]!.toUpperCase() + s.slice(1)
}

const STATUS_LABEL: Record<string, string> = {
  declared: "Pending",
  active:   "Running",
  blocked:  "Blocked",
  stale:    "Stale",
  done:     "Done",
  cancelled:"Cancelled",
}

const STATUS_COLOR: Record<string, string> = {
  declared: "text-status-declared",
  active:   "text-status-active",
  blocked:  "text-status-blocked",
  stale:    "text-status-stale",
  done:     "text-ink-faint",
  cancelled:"text-ink-faint",
}

export function TaskCardSimple({ task, onClick }: Props) {
  const isDone = task.status === "done" || task.status === "cancelled"
  const label = shortLabel(task)

  return (
    <button
      type="button"
      onClick={() => onClick?.(task)}
      className={[
        "group relative w-full animate-fade-in rounded-lg border border-line-subtle bg-bg-panel px-5 py-4 text-left transition",
        "hover:bg-bg-subtle hover:border-line-strong",
        isDone ? "opacity-60 hover:opacity-100" : "",
      ].join(" ")}
    >
      <div className="mb-1 flex items-center justify-between">
        <h3 className={`text-lg font-semibold tracking-tight ${isDone ? "text-ink-dim line-through" : "text-ink-primary"}`}>
          {label}
        </h3>
        <span className={`text-xs ${STATUS_COLOR[task.status] ?? "text-ink-faint"}`}>
          {STATUS_LABEL[task.status] ?? task.status}
        </span>
      </div>
      <p className="text-sm text-ink-dim">
        Worked by{" "}
        <span className={`font-medium capitalize ${devTextClass(task.developer)}`}>
          {task.developer}
        </span>
      </p>
    </button>
  )
}
