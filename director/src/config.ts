import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { parse as parseToml } from "smol-toml"
import type { AppConfig, Developer } from "./types.js"

const DEFAULT_PATH = resolve(process.cwd(), "developers.toml")

export function loadConfig(path = DEFAULT_PATH): AppConfig {
  const raw = readFileSync(path, "utf8")
  const parsed = parseToml(raw) as Record<string, unknown>

  const opencode = (parsed["opencode"] ?? {}) as Record<string, unknown>
  const director = (parsed["director"] ?? {}) as Record<string, unknown>
  const devList = (parsed["developer"] ?? []) as Array<Record<string, unknown>>

  if (typeof opencode["url"] !== "string") {
    throw new Error(`config: [opencode].url is required (string)`)
  }
  if (devList.length === 0) {
    throw new Error(`config: at least one [[developer]] entry is required`)
  }

  const developers: Developer[] = devList.map((d, i) => {
    if (typeof d["name"] !== "string" || typeof d["directory"] !== "string") {
      throw new Error(`config: [[developer]] #${i} requires 'name' and 'directory' (strings)`)
    }
    return { name: d["name"], directory: d["directory"] }
  })

  return {
    opencode: {
      url: opencode["url"] as string,
      password: typeof opencode["password"] === "string" ? (opencode["password"] as string) : undefined,
    },
    director: {
      mcp_port: typeof director["mcp_port"] === "number" ? (director["mcp_port"] as number) : 7070,
      hostname: typeof director["hostname"] === "string" ? (director["hostname"] as string) : "127.0.0.1",
    },
    developers,
  }
}

/**
 * Resolve a session directory to a developer name. The most-specific
 * (longest) matching directory prefix wins.
 */
export function resolveDeveloper(directory: string, developers: Developer[]): string | undefined {
  let best: Developer | undefined
  for (const d of developers) {
    if (directory === d.directory || directory.startsWith(d.directory + "/")) {
      if (!best || d.directory.length > best.directory.length) {
        best = d
      }
    }
  }
  return best?.name
}
