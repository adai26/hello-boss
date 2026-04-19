import type { Developer, AppConfig } from "./types.js"
import type { State } from "./state.js"

/**
 * Subscribes to OpenCode's SSE event streams to maintain the live
 * session→developer map and per-session activity timestamps.
 *
 * IMPORTANT: OpenCode's `/event` endpoint is **instance-scoped by directory**.
 * A single subscription only sees events for one instance — the one matching
 * the `?directory=` query (or the serve's own cwd as default). To observe
 * every developer's sessions we must spawn one SSE subscription per
 * developer directory in parallel.
 *
 * Why we don't seed from `GET /session`: see comment block in that endpoint
 * — OpenCode persists historical sessions on disk forever; seeding pollutes
 * broadcast targeting with dormant ghost sessions. We only register sessions
 * we observe live via SSE.
 */
export function startOpencodeIngest(config: AppConfig, state: State): { stop: () => void } {
  const subscriptions = config.developers.map((dev) =>
    subscribeForDeveloper(config, dev, state),
  )
  return {
    stop() {
      for (const s of subscriptions) s.stop()
    },
  }
}

interface Subscription {
  stop: () => void
}

function subscribeForDeveloper(config: AppConfig, dev: Developer, state: State): Subscription {
  let stopped = false
  let abort: AbortController | undefined
  let backoffMs = 500

  async function connect(): Promise<void> {
    if (stopped) return
    abort = new AbortController()
    const url = `${config.opencode.url.replace(/\/$/, "")}/event?directory=${encodeURIComponent(dev.directory)}`
    try {
      const headers: Record<string, string> = { Accept: "text/event-stream" }
      if (config.opencode.password) {
        headers["Authorization"] =
          "Basic " + Buffer.from(`opencode:${config.opencode.password}`).toString("base64")
      }
      console.log(`[ingest] (${dev.name}) connecting to ${url}`)
      const res = await fetch(url, { headers, signal: abort.signal })
      if (!res.ok || !res.body) {
        throw new Error(`unexpected status ${res.status}`)
      }
      console.log(`[ingest] (${dev.name}) connected`)
      backoffMs = 500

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
          handleFrame(frame, dev, state)
        }
      }
    } catch (e) {
      if (!stopped) {
        const msg = e instanceof Error ? e.message : String(e)
        console.warn(`[ingest] (${dev.name}) disconnected (${msg}); retrying in ${backoffMs}ms`)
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

function handleFrame(frame: string, dev: Developer, state: State): void {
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

  const props = event.properties ?? {}
  const info = props["info"] as { id?: string; directory?: string } | undefined
  const sessionID = (props["sessionID"] as string | undefined) ?? info?.id

  if (event.type === "session.created") {
    if (sessionID) {
      registerSession(sessionID, dev.name, state, "session.created")
    }
    return
  }

  if (!sessionID) return

  // The subscription is already scoped to dev's directory, so any sessionID
  // that produces events on this stream necessarily belongs to dev.
  if (!state.sessionToDeveloper.has(sessionID)) {
    registerSession(sessionID, dev.name, state, "live-event")
  }
  state.touchSessionActivity(sessionID)
  state.touchActivity(dev.name)
}

function registerSession(
  sessionID: string,
  developer: string,
  state: State,
  source: string,
): void {
  if (state.sessionToDeveloper.has(sessionID)) return
  state.sessionToDeveloper.set(sessionID, developer)
  state.touchSessionActivity(sessionID)
  state.touchActivity(developer)
  console.log(`[ingest] (${developer}) ${source} ${sessionID.slice(-8)}`)
}
