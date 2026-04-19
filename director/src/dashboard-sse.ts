import type { IncomingMessage, ServerResponse } from "node:http"
import type { State } from "./state.js"
import type { AppConfig } from "./types.js"

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "*",
}

export function handleDashboardOptions(_req: IncomingMessage, res: ServerResponse): void {
  res.writeHead(204, CORS_HEADERS).end()
}

export function handleDashboardSse(
  req: IncomingMessage,
  res: ServerResponse,
  state: State,
  config: AppConfig,
): void {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
    ...CORS_HEADERS,
  })

  // 1. Hello + initial snapshot (includes developer roster + last activity)
  send(res, "hello", { ts: new Date().toISOString() })
  send(res, "snapshot", {
    developers: config.developers.map((d) => ({ name: d.name, directory: d.directory })),
    tasks: [...state.tasks.values()],
    sessionToDeveloper: Object.fromEntries(state.sessionToDeveloper),
    lastActivity: Object.fromEntries(state.lastActivity),
    recent_events: state.events.slice(-50),
  })

  // 2. Stream task-lifecycle events
  const unsubEvent = state.subscribe((event) => {
    send(res, "event", event)
  })

  // 3. Stream throttled activity updates
  const unsubActivity = state.subscribeActivity((a) => {
    send(res, "activity", a)
  })

  // 4. Browser keepalive (idle SSE gets dropped otherwise)
  const keepalive = setInterval(() => {
    try {
      res.write(`: keepalive ${Date.now()}\n\n`)
    } catch {
      // connection closed — close handler cleans up
    }
  }, 15000)

  req.on("close", () => {
    unsubEvent()
    unsubActivity()
    clearInterval(keepalive)
    res.end()
  })
}

function send(res: ServerResponse, event: string, data: unknown): void {
  res.write(`event: ${event}\n`)
  res.write(`data: ${JSON.stringify(data)}\n\n`)
}
