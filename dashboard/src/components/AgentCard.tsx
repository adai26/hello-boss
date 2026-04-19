import { type AgentStatus, compactDuration } from "../lib/agent-status"
import { devTextClass } from "../lib/format"

interface Props {
  status: AgentStatus
}

const STATE_DOT: Record<AgentStatus["state"], string> = {
  working: "bg-status-active animate-pulse-slow",
  online: "bg-status-declared",
}

const STATE_LABEL: Record<AgentStatus["state"], string> = {
  working: "WORKING",
  online: "ONLINE",
}

export function AgentCard({ status }: Props) {
  const subtitle =
    status.state === "working" && status.currentTask
      ? status.currentTask.intent
      : `Available · last active ${compactDuration(status.idleForMs)} ago`

  return (
    <div
      className={[
        "animate-fade-in rounded-2xl border border-line-subtle bg-bg-panel px-5 py-4 transition",
        status.state === "working" ? "shadow-glow-active" : "",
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
