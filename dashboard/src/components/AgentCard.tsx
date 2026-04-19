import { type AgentStatus, compactDuration } from "../lib/agent-status"
import { devTextClass } from "../lib/format"

interface Props {
  status: AgentStatus
}

const STATE_DOT: Record<AgentStatus["state"], string> = {
  working: "bg-status-active animate-pulse-slow",
  idle: "bg-status-blocked",
  offline: "bg-ink-faint/50",
}

const STATE_LABEL: Record<AgentStatus["state"], string> = {
  working: "WORKING",
  idle: "IDLE",
  offline: "OFFLINE",
}

export function AgentCard({ status }: Props) {
  const subtitle = subtitleFor(status)

  return (
    <div
      className={[
        "animate-fade-in rounded-2xl border border-line-subtle bg-bg-panel px-5 py-4 transition",
        status.state === "working" ? "shadow-glow-active" : "",
        status.state === "offline" ? "opacity-60" : "",
      ].join(" ")}
    >
      <div className="mb-2 flex items-center justify-between">
        <div className={`text-xl font-semibold capitalize ${devTextClass(status.developer)}`}>
          {status.developer}
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-ink-faint">
          <span className={`h-2 w-2 rounded-full ${STATE_DOT[status.state]}`} />
          {STATE_LABEL[status.state]}
        </div>
      </div>
      <p className="truncate text-sm text-ink-dim" title={subtitle}>
        {subtitle}
      </p>
    </div>
  )
}

function subtitleFor(status: AgentStatus): string {
  if (status.state === "working" && status.currentTask) {
    return status.currentTask.intent
  }
  if (status.state === "idle") {
    if (status.idleForMs === undefined) return "Idle · awaiting task"
    return `Idle for ${compactDuration(status.idleForMs)}`
  }
  return "Offline · no active session"
}
