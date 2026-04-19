import { useEffect, useMemo, useState } from "react"
import { AgentCard } from "./components/AgentCard"
import { Header } from "./components/Header"
import { SessionDetail } from "./components/SessionDetail"
import { TaskCardSimple } from "./components/TaskCardSimple"
import { deriveAgentStatuses } from "./lib/agent-status"
import { useDirectorStream } from "./lib/sse"
import type { Task } from "./lib/types"

const STATUS_ORDER: Record<string, number> = {
  active: 0, declared: 1, blocked: 2, stale: 3, done: 4, cancelled: 5,
}

export function App() {
  const { state, connection } = useDirectorStream()
  const [selected, setSelected] = useState<Task | null>(null)

  // Tick every second so durations on cards stay fresh
  const [, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((x) => x + 1), 1000)
    return () => clearInterval(id)
  }, [])

  const agentStatuses = useMemo(() => deriveAgentStatuses(state), [state])
  const tasks = useMemo(() => {
    return [...state.tasks.values()]
      .filter((t) => t.status !== "done" && t.status !== "cancelled")
      .sort((a, b) => {
        const s = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9)
        if (s !== 0) return s
        return b.started_at.localeCompare(a.started_at)
      })
  }, [state.tasks])

  const selectedFresh = selected ? (state.tasks.get(selected.id) ?? selected) : null

  return (
    <div className="flex h-full flex-col">
      <Header connection={connection} />

      <main className="flex-1 overflow-y-auto px-8 py-8">
        <div className="mx-auto max-w-[1280px]">
          <Section title="Online team members">
            {agentStatuses.length === 0 ? (
              <Empty>No team members currently online.</Empty>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {agentStatuses.map((s) => (
                  <AgentCard key={s.developer} status={s} />
                ))}
              </div>
            )}
          </Section>

          <Section title="Ongoing tasks">
            {tasks.length === 0 ? (
              <Empty>No tasks in flight.</Empty>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {tasks.map((t) => (
                  <TaskCardSimple key={t.id} task={t} onClick={setSelected} />
                ))}
              </div>
            )}
          </Section>
        </div>
      </main>

      {selectedFresh && (
        <SessionDetail
          task={selectedFresh}
          conflictsWith={[]}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-10 last:mb-0">
      <h2 className="mb-4 text-sm font-semibold tracking-tight text-ink-dim">{title}</h2>
      {children}
    </section>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line-subtle bg-bg-panel/40 px-5 py-10 text-center text-sm text-ink-faint">
      {children}
    </div>
  )
}
