import type { ConnectionState } from "../lib/types"

interface Props {
  connection: ConnectionState
  agentCount: number
  taskCount: number
}

const CONN_LABEL: Record<ConnectionState, string> = {
  connecting: "CONNECTING",
  open: "LIVE",
  reconnecting: "RECONNECTING",
  closed: "OFFLINE",
}

const CONN_DOT: Record<ConnectionState, string> = {
  connecting: "bg-status-blocked animate-pulse-slow",
  open: "bg-status-active animate-pulse-slow",
  reconnecting: "bg-status-blocked animate-pulse-slow",
  closed: "bg-status-conflict",
}

export function Header({ connection, agentCount, taskCount }: Props) {
  return (
    <header className="flex items-center justify-between border-b border-line-subtle bg-bg-panel px-6 py-3">
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-xs uppercase tracking-[0.2em] text-ink-faint">
          hello-boss
        </span>
        <h1 className="font-sans text-lg font-semibold tracking-tight text-ink-primary">
          Mission Control
        </h1>
      </div>

      <div className="flex items-center gap-5 font-mono text-xs uppercase tracking-wider">
        <span className="text-ink-dim">
          <span className="mr-1 text-ink-faint">agents</span>
          <span className="tabular-nums text-ink-primary">{agentCount}</span>
        </span>
        <span className="text-ink-dim">
          <span className="mr-1 text-ink-faint">tasks</span>
          <span className="tabular-nums text-ink-primary">{taskCount}</span>
        </span>
        <div className="flex items-center gap-2 rounded-md border border-line-subtle bg-bg-subtle px-2.5 py-1">
          <span className={`h-2 w-2 rounded-full ${CONN_DOT[connection]}`} />
          <span className="text-ink-dim">{CONN_LABEL[connection]}</span>
        </div>
      </div>
    </header>
  )
}
