import type { State } from "./state.js"
import type { AppConfig } from "./types.js"
import { resolveDeveloper } from "./config.js"

/**
 * Subscribes to OpenCode's /event SSE stream. Phase 1 use:
 *   - On session.created: resolve developer from directory and store mapping.
 *   - Log everything else for visibility.
 *
 * Reconnects with backoff on disconnect.
 */
export function startOpencodeIngest(config: AppConfig, state: State): { stop: () => void } {
  const url = `${config.opencode.url.replace(/\/$/, "")}/event`
  let stopped = false
  let abort: AbortController | undefined
  let backoffMs = 500

  async function connect(): Promise<void> {
    if (stopped) return
    abort = new AbortController()
    try {
      console.log(`[ingest] connecting to ${url}`)
      const headers: Record<string, string> = { Accept: "text/event-stream" }
      if (config.opencode.password) {
        headers["Authorization"] =
          "Basic " + Buffer.from(`opencode:${config.opencode.password}`).toString("base64")
      }
      const res = await fetch(url, { headers, signal: abort.signal })
      if (!res.ok || !res.body) {
        throw new Error(`unexpected status ${res.status}`)
      }
      console.log(`[ingest] connected`)
      backoffMs = 500

      // Also seed our session→developer map by listing existing sessions
      seedSessions(config, state).catch((e) =>
        console.warn(`[ingest] initial session list failed:`, e instanceof Error ? e.message : e),
      )

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
      let buf = ""
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buf += value
        let idx: number
        while ((idx = buf.indexOf("\n\n")) !== -1) {
          const frame = buf.slice(0, idx)
          buf = buf.slice(idx + 2)
          handleFrame(frame, config, state)
        }
      }
    } catch (e) {
      if (!stopped) {
        const msg = e instanceof Error ? e.message : String(e)
        console.warn(`[ingest] disconnected (${msg}); retrying in ${backoffMs}ms`)
      }
    } finally {
      abort = undefined
    }
    if (!stopped) {
      await new Promise((r) => setTimeout(r, backoffMs))
      backoffMs = Math.min(backoffMs * 2, 15000)
      void connect()
    }
  }

  void connect()

  return {
    stop() {
      stopped = true
      abort?.abort()
    },
  }
}

function handleFrame(frame: string, config: AppConfig, state: State): void {
  const dataLines = frame
    .split("\n")
    .filter((l) => l.startsWith("data: "))
    .map((l) => l.slice(6))
  if (dataLines.length === 0) return
  const json = dataLines.join("\n")
  let event: { type?: string; properties?: Record<string, unknown> }
  try {
    event = JSON.parse(json)
  } catch {
    return
  }
  if (!event.type) return

  // 1. First, handle session registration so we can attribute later events
  if (event.type === "session.created") {
    const props = event.properties ?? {}
    const info = props["info"] as { id?: string; directory?: string } | undefined
    const sessionID =
      (props["sessionID"] as string | undefined) ?? info?.id
    const directory = info?.directory
    if (sessionID && directory) {
      const developer = resolveDeveloper(directory, config.developers)
      if (developer) {
        state.sessionToDeveloper.set(sessionID, developer)
        state.touchActivity(developer)
        console.log(`[ingest] session.created ${sessionID.slice(-8)} → ${developer} (${directory})`)
      } else {
        console.log(
          `[ingest] session.created ${sessionID.slice(-8)} → (no developer match for ${directory})`,
        )
      }
    }
    return
  }

  // 2. For every other event, if we can resolve a developer from sessionID,
  //    treat it as activity. This covers message.updated, message.part.*,
  //    session.status, session.idle, tool events, etc.
  const sessionID =
    (event.properties?.["sessionID"] as string | undefined) ??
    ((event.properties?.["info"] as { id?: string } | undefined)?.id)
  if (sessionID) {
    const developer = state.sessionToDeveloper.get(sessionID)
    if (developer) state.touchActivity(developer)
  }
}

async function seedSessions(config: AppConfig, state: State): Promise<void> {
  const url = `${config.opencode.url.replace(/\/$/, "")}/session`
  const headers: Record<string, string> = {}
  if (config.opencode.password) {
    headers["Authorization"] =
      "Basic " + Buffer.from(`opencode:${config.opencode.password}`).toString("base64")
  }
  const res = await fetch(url, { headers })
  if (!res.ok) return
  const sessions = (await res.json()) as Array<{ id: string; directory: string }>
  for (const s of sessions) {
    const developer = resolveDeveloper(s.directory, config.developers)
    if (developer) state.sessionToDeveloper.set(s.id, developer)
  }
  console.log(
    `[ingest] seeded ${state.sessionToDeveloper.size} session→developer mapping(s) from existing sessions`,
  )
}
