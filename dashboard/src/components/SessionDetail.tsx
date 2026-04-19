import { devBadgeClass, timeAgo } from "../lib/format"
import type { Task } from "../lib/types"

interface Props {
  task: Task
  conflictsWith: string[]
  onClose: () => void
}

const STATUS_LABEL: Record<string, string> = {
  declared: "DECLARED",
  active: "ACTIVE",
  blocked: "BLOCKED",
  stale: "STALE",
  done: "DONE",
  cancelled: "CANCELLED",
}

export function SessionDetail({ task, conflictsWith, onClose }: Props) {
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-line-strong bg-bg-panel p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className={`rounded-md border px-2 py-0.5 font-mono text-xs uppercase tracking-wider ${devBadgeClass(task.developer)}`}
            >
              {task.developer}
            </span>
            <span className="font-mono text-xs uppercase tracking-wider text-ink-dim">
              {STATUS_LABEL[task.status] ?? task.status}
            </span>
          </div>
          <button
            onClick={onClose}
            className="font-mono text-xs uppercase tracking-wider text-ink-faint hover:text-ink-primary"
          >
            close ✕
          </button>
        </div>

        <h2 className="mb-4 text-lg font-semibold leading-snug text-ink-primary">{task.intent}</h2>

        <Section label="Task ID">
          <code className="font-mono text-sm text-ink-primary">{task.id}</code>
        </Section>

        <Section label="Started">
          <span className="text-sm text-ink-primary">{timeAgo(task.started_at)}</span>
          <span className="ml-2 font-mono text-xs text-ink-faint">{task.started_at}</span>
        </Section>

        <Section label="Last heartbeat">
          <span className="text-sm text-ink-primary">{timeAgo(task.last_heartbeat)}</span>
          <span className="ml-2 font-mono text-xs text-ink-faint">{task.last_heartbeat}</span>
        </Section>

        <Section label="Estimated duration">
          <span className="text-sm text-ink-primary">{task.est_duration_min} min</span>
        </Section>

        <Section label="Scope · paths">
          <ChipList items={task.scope.paths} />
        </Section>
        <Section label="Scope · modules">
          <ChipList items={task.scope.modules} accent="modules" />
        </Section>
        <Section label="Scope · concepts">
          <ChipList items={task.scope.concepts} />
        </Section>

        {conflictsWith.length > 0 && (
          <Section label="Conflicts">
            <div className="flex flex-wrap gap-2">
              {conflictsWith.map((id) => (
                <code
                  key={id}
                  className="rounded border border-status-conflict/50 bg-status-conflict/10 px-2 py-0.5 font-mono text-xs text-status-conflict"
                >
                  {id}
                </code>
              ))}
            </div>
          </Section>
        )}

        {task.summary && (
          <Section label="Completion summary">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-primary">
              {task.summary}
            </p>
          </Section>
        )}
      </div>
    </div>
  )
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-ink-faint">
        {label}
      </div>
      <div>{children}</div>
    </div>
  )
}

function ChipList({ items, accent }: { items: string[]; accent?: "modules" }) {
  if (items.length === 0) return <span className="text-sm text-ink-faint">—</span>
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((it) => (
        <span
          key={it}
          className={[
            "rounded px-2 py-0.5 font-mono text-xs",
            accent === "modules"
              ? "border border-status-active/50 bg-status-active/10 text-status-active"
              : "bg-bg-subtle text-ink-dim",
          ].join(" ")}
        >
          {it}
        </span>
      ))}
    </div>
  )
}
