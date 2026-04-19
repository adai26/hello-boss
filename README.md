# hello-boss

A real-time coordination layer for teams running AI coding agents in parallel.

When multiple developers are running OpenCode (or another agent runtime), each
agent normally works in isolation — unaware of what teammates are doing,
invisible to engineering managers, and impossible to halt collectively when
something goes wrong on production.

`hello-boss` solves three problems at once:

1. **Shared context.** Every agent queries the team's shared task registry
   before committing to new work, detects semantic overlap with peers, and
   asks the developer to confirm before stepping into a conflict.
2. **Live visibility.** A web dashboard shows which agents are online and
   what each is currently working on, streamed from the backend over SSE.
3. **Boss broadcast.** The team lead has their own MCP-attached agent that
   can fan out a single natural-language directive (incident, halt-work,
   schedule change) to every team member's session in one shot.

For a non-technical product summary in Chinese, see
[`SUMMARY.zh-CN.md`](./SUMMARY.zh-CN.md). For the full design spec
(architecture, data models, MCP tool contracts, lessons learned), see
[`plan.md`](./plan.md).

## Demo

A screen recording of the end-to-end flow — alice and bob detecting a
semantic conflict, then the boss broadcasting a halt — is checked in at
[`demo.mov`](./demo.mov).

---

## Architecture at a glance

```
┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐
│ Alice TUI   │  │  Bob TUI    │  │ Carol TUI   │  │  Boss TUI   │
│ (opencode   │  │ (opencode   │  │ (opencode   │  │ (opencode   │
│  attach)    │  │  attach)    │  │  attach)    │  │  attach)    │
└──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘
       └────────────────┼────────────────┼────────────────┘
                        │ SSE + REST     │
                        ▼                ▼
              ┌─────────────────────────────────┐
              │     opencode serve  :4096       │
              │  (one shared OpenCode runtime)  │
              └─────────────┬───────────────────┘
                            │ /event SSE (per-developer subscription)
                            │ POST /session/:id/prompt_async
                            ▼
              ┌─────────────────────────────────┐
              │     Director Server  :7070      │
              │  ┌──────────────┐ ┌──────────┐  │
              │  │  Team MCP    │ │ Boss MCP │  │
              │  │ /mcp/team    │ │ /mcp/boss│  │
              │  └──────────────┘ └──────────┘  │
              │  In-memory task registry        │
              │  Per-session activity tracking  │
              │  Dashboard SSE fan-out          │
              └─────────────┬───────────────────┘
                            │ /dashboard/events SSE
                            ▼
                  ┌──────────────────┐
                  │ Dashboard :5173  │
                  │ (React + Vite)   │
                  └──────────────────┘
```

Three packages live here:

| Path | What it is |
|---|---|
| [`director/`](./director) | Node + TypeScript HTTP server. Hosts the Team MCP, Boss MCP, dashboard SSE feed, and in-memory state. Subscribes to one OpenCode SSE stream per developer directory. |
| [`dashboard/`](./dashboard) | Vite + React + Tailwind dashboard. Shows online team members and ongoing tasks, live via SSE. |
| [`demo/`](./demo) | Per-developer scaffolding: `alice-app/`, `bob-app/`, `carol-app/`, `boss-app/`. Each has an `AGENTS.md` (the imperative coordination protocol), an `opencode.json` pointing to the right MCP, and a `task-coordinator` Skill. |

---

## Quick start

You'll want five terminals open.

### 1. OpenCode runtime

Once, in any directory:

```bash
opencode serve --port 4096 --hostname 127.0.0.1
```

### 2. Director Server

```bash
cd director
npm install
npm start
# → Team MCP at  http://127.0.0.1:7070/mcp/team
# → Boss MCP at  http://127.0.0.1:7070/mcp/boss
# → Dashboard SSE at /dashboard/events
```

### 3. Dashboard

```bash
cd dashboard
npm install
npm run dev
# → http://127.0.0.1:5173
```

### 4. Team-member TUIs (one per developer)

Open a new terminal for each developer you want to demo with:

```bash
opencode attach http://127.0.0.1:4096 --dir /path/to/hello-boss/demo/alice-app
opencode attach http://127.0.0.1:4096 --dir /path/to/hello-boss/demo/bob-app
opencode attach http://127.0.0.1:4096 --dir /path/to/hello-boss/demo/carol-app
```

The `--dir` flag is mandatory — it's how the Director attributes sessions to
the right developer.

### 5. Boss TUI

```bash
opencode attach http://127.0.0.1:4096 --dir /path/to/hello-boss/demo/boss-app
```

That's it. Open a fresh session in each TUI and you're ready to demo.

---

## How the protocol works

Every team-member agent follows a four-step contract enforced by its
`AGENTS.md`:

1. **`list_active_tasks`** — pure query. See what the team is doing right now.
2. **Judge conflict.** If your planned work overlaps semantically with a
   teammate's active task, **stop and ask the human** whether to proceed.
3. **`commit_task`** — only after the user has approved (or there was no
   conflict). This is the moment the work becomes visible on the dashboard.
4. **`update_task` / `complete_task`** — heartbeat as you work, summarize
   when you finish.

The boss has a separate MCP with two tools:

- **`list_active_agents`** — structured snapshot of who's online and what
  they're working on.
- **`broadcast(message, urgency)`** — fan out a `<system-reminder>`-wrapped
  message to every active team session. Receiving agents treat it as
  legitimate operational signal, not user input.

Plain visible user-role injections are deliberately not used — smart models
treat them as prompt-injection attempts. The combination of project-level
`AGENTS.md` (which establishes the Director as real infrastructure) plus
`<system-reminder>` tags (OpenCode's native trusted-channel pattern) makes
broadcasts land reliably.

---

## Project conventions

- Backend: Node 22+, TypeScript (strict), ESM, plain `node:http` (no framework)
- Frontend: React 18, Vite, TypeScript (strict), Tailwind CSS
- State: in-memory only — no SQLite, no persistence. State is lost on
  Director restart; that's intentional for the demo.
- LLM: not used on the Director side today. The agent's own LLM does all
  the intent extraction and conflict reasoning. A future Phase 2 may add a
  Vercel-AI-SDK-based semantic conflict engine on the Director.

---

## Documents

| File | Purpose |
|---|---|
| [`plan.md`](./plan.md) | Full design spec: architecture, data models, MCP tool contracts, lifecycle, demo script, decision log. The source of truth. |
| [`SUMMARY.zh-CN.md`](./SUMMARY.zh-CN.md) | Non-technical product summary in Chinese, suitable for a PPT or stakeholder readout. |
| [`demo/README.md`](./demo/README.md) | Original smoke-test runbook from before the Director existed. Mostly historical. |
| Per-app `AGENTS.md` | The imperative coordination protocol each agent must follow. Load-bearing — see comments in those files. |
