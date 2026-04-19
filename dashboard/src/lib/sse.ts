import { useEffect, useReducer, useRef, useState } from "react"
import type {
  ActivitySignal,
  ConnectionState,
  Developer,
  Snapshot,
  Task,
  TaskEvent,
} from "./types"

const DIRECTOR_URL = "http://127.0.0.1:7070"

export interface DashboardState {
  developers: Developer[]
  tasks: Map<string, Task>
  events: TaskEvent[]
  sessionToDeveloper: Record<string, string>
  /** developer name → last activity ISO timestamp */
  lastActivity: Record<string, string>
}

const initialState: DashboardState = {
  developers: [],
  tasks: new Map(),
  events: [],
  sessionToDeveloper: {},
  lastActivity: {},
}

type Action =
  | { type: "snapshot"; snapshot: Snapshot }
  | { type: "event"; event: TaskEvent }
  | { type: "activity"; signal: ActivitySignal }

function reducer(state: DashboardState, action: Action): DashboardState {
  switch (action.type) {
    case "snapshot": {
      const tasks = new Map<string, Task>()
      for (const t of action.snapshot.tasks) tasks.set(t.id, t)
      return {
        developers: action.snapshot.developers,
        tasks,
        events: action.snapshot.recent_events.slice(-100),
        sessionToDeveloper: action.snapshot.sessionToDeveloper,
        lastActivity: action.snapshot.lastActivity,
      }
    }

    case "event": {
      const e = action.event
      const tasks = new Map(state.tasks)
      let events = [...state.events, e]
      if (events.length > 200) events = events.slice(-200)

      if (e.details?.task) {
        tasks.set(e.details.task.id, e.details.task)
      }

      // Treat the event itself as an activity signal for the developer.
      const lastActivity =
        e.developer
          ? { ...state.lastActivity, [e.developer]: e.ts }
          : state.lastActivity

      return { ...state, tasks, events, lastActivity }
    }

    case "activity": {
      return {
        ...state,
        lastActivity: { ...state.lastActivity, [action.signal.developer]: action.signal.ts },
      }
    }
  }
}

export function useDirectorStream(): {
  state: DashboardState
  connection: ConnectionState
} {
  const [state, dispatch] = useReducer(reducer, initialState)
  const [connection, setConnection] = useState<ConnectionState>("connecting")
  const esRef = useRef<EventSource | null>(null)

  useEffect(() => {
    let stopped = false
    let backoff = 500

    const connect = () => {
      if (stopped) return
      setConnection((prev) => (prev === "open" ? "reconnecting" : "connecting"))

      const es = new EventSource(`${DIRECTOR_URL}/dashboard/events`)
      esRef.current = es

      es.addEventListener("snapshot", (ev) => {
        try {
          const snap = JSON.parse((ev as MessageEvent).data) as Snapshot
          dispatch({ type: "snapshot", snapshot: snap })
          setConnection("open")
          backoff = 500
        } catch (err) {
          console.warn("dashboard snapshot parse error", err)
        }
      })

      es.addEventListener("event", (ev) => {
        try {
          const e = JSON.parse((ev as MessageEvent).data) as TaskEvent
          dispatch({ type: "event", event: e })
        } catch (err) {
          console.warn("dashboard event parse error", err)
        }
      })

      es.addEventListener("activity", (ev) => {
        try {
          const a = JSON.parse((ev as MessageEvent).data) as ActivitySignal
          dispatch({ type: "activity", signal: a })
        } catch (err) {
          console.warn("dashboard activity parse error", err)
        }
      })

      es.onerror = () => {
        es.close()
        if (stopped) return
        setConnection("reconnecting")
        setTimeout(connect, backoff)
        backoff = Math.min(backoff * 2, 10000)
      }
    }

    connect()

    return () => {
      stopped = true
      esRef.current?.close()
    }
  }, [])

  return { state, connection }
}
