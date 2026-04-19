import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js"
import { randomUUID } from "node:crypto"
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"
import { z } from "zod"

const PORT = Number(process.env.PORT ?? 7070)

function logCall(developer: string | undefined, tool: string, args: unknown) {
  const ts = new Date().toISOString()
  console.log(`\n[${ts}] [${developer ?? "?"}] ${tool}`)
  console.log(JSON.stringify(args, null, 2))
}

function makeServer(developer: string | undefined) {
  const server = new McpServer(
    { name: "hello-boss-team-stub", version: "0.0.1" },
    { capabilities: { tools: {} } },
  )

  server.tool(
    "declare_task",
    "Declare a new coding task to the Director. Call before any non-trivial work.",
    {
      intent: z.string().describe("Short human-readable description of the task"),
      scope: z.object({
        paths: z.array(z.string()).describe("Expected file paths (glob OK)"),
        modules: z.array(z.string()).describe("Affected module/area names"),
        concepts: z.array(z.string()).describe("Semantic concepts (e.g., 'JWT', 'login flow')"),
      }),
      est_duration_min: z.number().describe("Estimated duration in minutes"),
      blocks_others: z.boolean().optional(),
      depends_on: z.array(z.string()).optional(),
    },
    async (args) => {
      logCall(developer, "declare_task", args)
      const taskId = `task_${randomUUID().slice(0, 8)}`
      const response = {
        task_id: taskId,
        conflict_check: {
          conflict_level: "none",
          overlapping_tasks: [],
          recommended_action: "proceed",
          reasoning: "Stub server: no conflict detection logic yet.",
          suggested_alternative: null,
        },
        directive: "Proceed with your declared task.",
        pending_directives: [],
      }
      return { content: [{ type: "text", text: JSON.stringify(response, null, 2) }] }
    },
  )

  server.tool(
    "update_task",
    "Heartbeat + progress update. Call after every major step.",
    {
      task_id: z.string(),
      progress_note: z.string().optional(),
    },
    async (args) => {
      logCall(developer, "update_task", args)
      const response = { ok: true, pending_directives: [] }
      return { content: [{ type: "text", text: JSON.stringify(response, null, 2) }] }
    },
  )

  server.tool(
    "complete_task",
    "Mark a task as done. Provide a summary of what changed.",
    {
      task_id: z.string(),
      summary: z.string(),
    },
    async (args) => {
      logCall(developer, "complete_task", args)
      const response = { ok: true, unblocked_tasks: [], received_handoffs: [] }
      return { content: [{ type: "text", text: JSON.stringify(response, null, 2) }] }
    },
  )

  return server
}

const httpServer = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  if (!req.url?.startsWith("/mcp")) {
    res.writeHead(404).end("Not Found")
    return
  }

  const developer = (req.headers["x-developer"] as string | undefined) ?? undefined

  // Basic request logging — so we can see the MCP handshake on first connect
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url} (developer=${developer ?? "?"})`)

  // Stateless mode: each request is fully independent. Perfect for our simple
  // request/response tools (no progress notifications, no streaming).
  const server = makeServer(developer)
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // ← stateless
  })

  res.on("close", () => {
    transport.close()
    server.close()
  })

  await server.connect(transport)

  // Read body for POST so we can pass it pre-parsed to handleRequest
  let body: unknown = undefined
  if (req.method === "POST") {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk as Buffer)
    const raw = Buffer.concat(chunks).toString("utf8")
    if (raw) {
      try {
        body = JSON.parse(raw)
      } catch {
        body = raw
      }
    }
  }

  await transport.handleRequest(req, res, body)
})

httpServer.listen(PORT, () => {
  console.log(`hello-boss MCP stub listening on http://127.0.0.1:${PORT}/mcp (stateless mode)`)
  console.log("Waiting for OpenCode agent calls...")
})
