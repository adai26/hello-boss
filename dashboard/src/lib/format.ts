export function shortId(id: string): string {
  return id.length > 12 ? id.slice(-8) : id
}

export function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  if (ms < 5_000) return "just now"
  if (ms < 60_000) return `${Math.floor(ms / 1000)}s ago`
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)}m ago`
  if (ms < 86_400_000) return `${Math.floor(ms / 3_600_000)}h ago`
  return new Date(iso).toLocaleString()
}

export function clockTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })
}

const DEV_COLORS: Record<string, string> = {
  alice: "text-dev-alice",
  bob: "text-dev-bob",
  carol: "text-dev-carol",
  dana: "text-dev-dana",
}

const DEV_BG: Record<string, string> = {
  alice: "bg-dev-alice/15 text-dev-alice border-dev-alice/40",
  bob: "bg-dev-bob/15 text-dev-bob border-dev-bob/40",
  carol: "bg-dev-carol/15 text-dev-carol border-dev-carol/40",
  dana: "bg-dev-dana/15 text-dev-dana border-dev-dana/40",
}

export function devTextClass(name: string | undefined): string {
  if (!name) return "text-dev-unknown"
  return DEV_COLORS[name.toLowerCase()] ?? "text-dev-unknown"
}

export function devBadgeClass(name: string | undefined): string {
  if (!name) return "bg-bg-subtle text-ink-dim border-line-subtle"
  return DEV_BG[name.toLowerCase()] ?? "bg-bg-subtle text-ink-dim border-line-subtle"
}
