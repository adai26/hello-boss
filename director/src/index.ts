import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js"
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"
import { loadConfig } from "./config.js"
import { handleDashboardOptions, handleDashboardSse } from "./dashboard-sse.js"
import { startOpencodeIngest } from "./opencode-ingest.js"
import { State } from "./state.js"
import { buildTeamMcpServer } from "./team-mcp.js"

async function main() {
  const config = loadConfig()
  const state = new State()

  console.log(`[boot] hello-boss Director`)
  console.log(`[boot] developers: ${config.developers.map((d) => d.name).join(", ")}`)
  console.log(`[boot] opencode  : ${config.opencode.url}`)

  // Subscribe to OpenCode SSE for session→developer attribution + observability.
  startOpencodeIngest(config, state)

  // HTTP server: Team MCP + dashboard SSE + status routes.
  const httpServer = createServer(async (req, res) => {
    const url = req.url ?? "/"
    const method = req.method ?? "GET"

    if (url === "/healthz") {
      res.writeHead(200, { "Content-Type": "text/plain" }).end("ok")
      return
    }
    if (url === "/state") {
      const snapshot = {
        tasks: [...state.tasks.values()],
        sessionToDeveloper: Object.fromEntries(state.sessionToDeveloper),
        recent_events: state.events.slice(-50),
      }
      res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" })
        .end(JSON.stringify(snapshot, null, 2))
      return
    }
    if (url === "/dashboard/events") {
      if (method === "OPTIONS") {
        handleDashboardOptions(req, res)
        return
      }
      handleDashboardSse(req, res, state, config)
      return
    }
    if (url.startsWith("/mcp")) {
      await handleMcp(req, res, state)
      return
    }
    res.writeHead(404).end("Not Found")
  })

  httpServer.listen(config.director.mcp_port, config.director.hostname, () => {
    const base = `http://${config.director.hostname}:${config.director.mcp_port}`
    console.log(`[boot] Team MCP        : ${base}/mcp`)
    console.log(`[boot] Dashboard SSE   : ${base}/dashboard/events`)
    console.log(`[boot] State (JSON)    : ${base}/state`)
  })
}

async function handleMcp(req: IncomingMessage, res: ServerResponse, state: State): Promise<void> {
  const developer = (req.headers["x-developer"] as string | undefined) ?? undefined

  console.log(`[mcp] ${req.method} ${req.url} (developer=${developer ?? "?"})`)

  const server = buildTeamMcpServer(developer, state)
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined })

  res.on("close", () => {
    transport.close()
    server.close()
  })

  await server.connect(transport)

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
}

main().catch((e) => {
  console.error(`[boot] fatal:`, e)
  process.exit(1)
})
