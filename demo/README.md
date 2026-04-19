# Smoke test setup

Goal: prove that an OpenCode agent, given AGENTS.md + the task-coordinator Skill
+ an MCP server registered in `opencode.json`, will actually call `declare_task`
when prompted with a real task — and honor the response.

## Layout

```
demo/
├── alice-app/                       ← Alice's "project"
│   ├── AGENTS.md                   ← Director context section
│   ├── opencode.json               ← MCP config (X-Developer: alice)
│   └── .opencode/skills/task-coordinator/SKILL.md
├── bob-app/                         ← Bob's "project" (same shape)
└── mcp-stub/                        ← stub MCP server
    ├── package.json
    └── src/server.ts
```

## Run the smoke test

**Terminal 1 — install + start the stub MCP server:**

```bash
cd demo/mcp-stub
npm install
npm start
# → "hello-boss MCP stub listening on http://127.0.0.1:7070/mcp"
```

**Terminal 2 — make sure opencode serve is running:**

```bash
opencode serve --port 4096 --hostname 127.0.0.1
```

**Terminal 3 — Alice's TUI:**

```bash
opencode attach http://127.0.0.1:4096 --dir /Users/liangjun/Code/hello-boss/demo/alice-app
```

In the TUI, prompt:

> *refactor the auth module to use JWT instead of session cookies*

## Pass criteria

In Terminal 1 (the stub MCP), you should see logs like:

```
[2026-04-18T...] [alice] declare_task
{
  "intent": "Refactor auth module to use JWT instead of session cookies",
  "scope": {
    "paths": ["src/auth/**"],
    "modules": ["auth"],
    "concepts": ["JWT", "session", "authentication"]
  },
  "est_duration_min": ...
}
```

If you see this, the wiring works:
- AGENTS.md was loaded (model knows about Director)
- Skill was discovered and applied (model knew to call declare_task)
- opencode.json registered the MCP server (call routed to our stub)
- The agent honored the `directive: "Proceed."` and continued

## Troubleshooting

- **No declare_task call**: model ignored the Skill. Either the Skill needs
  stronger imperative language, or the model wasn't sufficiently steered by
  AGENTS.md. Try a more explicit prompt: "before starting, declare your task
  to the Director."
- **MCP connection error in OpenCode**: check `opencode mcp list` and
  `opencode mcp` to debug the registration. Ensure `oauth: false` is set
  in opencode.json (our stub doesn't implement OAuth).
- **`X-Developer` header missing**: check the `headers` block in opencode.json.
  In a future hardening pass, the Director rejects MCP calls without it.
