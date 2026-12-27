import { build } from "esbuild";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

/** Bundles the site's calculator for the MCP server. Returns the code; writes it when `write` is set. */
export async function buildMcpEngine({ write = false } = {}) {
  const result = await build({
    absWorkingDir: root,
    entryPoints: ["src/mcp/engine.ts"],
    outfile: "server/mcp/engine.cjs",
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node18",
    define: { "import.meta.env.DEV": "false" },
    banner: { js: "// Generated from src/ by `npm run build:mcp`. Do not edit." },
    minifySyntax: true, // drops the dev-only logging, which would corrupt stdio
    write,
  });
  return write ? null : result.outputFiles[0].text;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildMcpEngine({ write: true });
