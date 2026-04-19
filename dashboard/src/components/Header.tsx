import type { ConnectionState } from "../lib/types"

interface Props {
  connection: ConnectionState
}

const CONN_LABEL: Record<ConnectionState, string> = {
  connecting:    "Connecting",
  open:          "Live",
  reconnecting:  "Reconnecting",
  closed:        "Offline",
}

const CONN_DOT: Record<ConnectionState, string> = {
  connecting:    "bg-status-blocked animate-pulse-slow",
  open:          "bg-status-active animate-pulse-slow",
  reconnecting:  "bg-status-blocked animate-pulse-slow",
  closed:        "bg-status-conflict",
}

export function Header({ connection }: Props) {
  return (
    <header className="flex items-center justify-between border-b border-line-subtle bg-bg-panel px-6 py-3">
      <span className="text-sm font-semibold tracking-tight text-ink-primary">
        hello-boss
      </span>

      <div className="flex items-center gap-2 rounded-md border border-line-subtle bg-bg-subtle px-2.5 py-1">
        <span className={`h-1.5 w-1.5 rounded-full ${CONN_DOT[connection]}`} />
        <span className="text-xs text-ink-dim">{CONN_LABEL[connection]}</span>
      </div>
    </header>
  )
}
