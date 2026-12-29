import { useCallback, useState } from "react";
import type { ReactNode } from "react";
import { Deck, Glass, Machine, PixelIcon, Screen } from "../Machine";
import type { MachineState } from "../Machine";

const MCP_CONFIG_CLAUDE = `{
  "mcpServers": {
    "tup-calculator": {
      "command": "npx",
      "args": ["-y", "tup-calculator-mcp@latest"],
      "env": {
        "FMP_API_KEY": "YOUR_API_KEY_HERE"
      }
    }
  }
}`;

const MCP_CONFIG_CLAUDE_CODE = `claude mcp add tup-calculator \\
  -e FMP_API_KEY=YOUR_API_KEY_HERE \\
  -- npx -y tup-calculator-mcp@latest`;

const MCP_CONFIG_CLAUDE_PAIRED = `{
  "mcpServers": {
    "tup-calculator": {
      "command": "npx",
      "args": ["-y", "tup-calculator-mcp@latest"]
    },
    "fmp": {
      "command": "npx",
      "args": ["-y", "financial-modeling-prep-mcp-server",
               "--fmp-token=YOUR_API_KEY_HERE"]
    }
  }
}`;

const MCP_CONFIG_CLAUDE_CODE_PAIRED = `# Add both servers:
claude mcp add tup-calculator -- npx -y tup-calculator-mcp@latest

claude mcp add fmp \\
  -- npx -y financial-modeling-prep-mcp-server \\
  --fmp-token=YOUR_API_KEY_HERE`;

const MCP_CONFIG_CHATGPT = `# ChatGPT MCP support is rolling out gradually.
# When available, add via Settings → Tools → MCP Servers:

Server Name: tup-calculator
Command: npx -y tup-calculator-mcp@latest
Environment: FMP_API_KEY=YOUR_API_KEY_HERE`;

const MCP_CONFIG_GEMINI = `# Gemini MCP support is rolling out gradually.
# When available, add via Settings → Extensions → MCP:

Server Name: tup-calculator
Command: npx -y tup-calculator-mcp@latest
Environment: FMP_API_KEY=YOUR_API_KEY_HERE`;

const FMP_DOCS = "https://financialmodelingprep.com/developer/docs";

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [code]);
  return (
    <div className="code">
      <button type="button" className="key" onClick={handleCopy} aria-label={copied ? "Copied" : "Copy to clipboard"}>{copied ? <PixelIcon name="check" /> : "Copy"}</button>
      <pre>{code}</pre>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: ReactNode; children?: ReactNode }) {
  return (
    <li className="step">
      <span className="step-n" aria-hidden="true">{n}</span>
      <div><p className="prose">{title}</p>{children}</div>
    </li>
  );
}

const GetKey = ({ n }: { n: number }) => (
  <Step n={n} title={<>Get a free API key from <a href={FMP_DOCS} target="_blank" rel="noopener noreferrer">Financial Modeling Prep</a></>} />
);

const Prompt = ({ children }: { children: ReactNode }) => <div className="callout" style={{ marginTop: 8 }}><p className="prose"><em>{children}</em></p></div>;

function ClaudeInstructions() {
  const [paired, setPaired] = useState(false);
  return (
    <div className="manual">
      <h2 className="title">Claude Desktop &amp; Claude Code</h2>
      <div className="bank" role="group" aria-label="Setup">
        <button type="button" aria-pressed={!paired} onClick={() => setPaired(false)}>Standalone</button>
        <button type="button" aria-pressed={paired} onClick={() => setPaired(true)}>Paired with FMP MCP</button>
      </div>
      {paired && (
        <div className="callout">
          <p className="prose">
            <strong>Power User Setup:</strong> Pair TUP Calculator with the{" "}
            <a href="https://github.com/imbenrabi/Financial-Modeling-Prep-MCP-Server" target="_blank" rel="noopener noreferrer">FMP MCP Server</a>{" "}
            to get 250+ financial data tools alongside TUP analysis. Your AI fetches data via FMP MCP and runs it through the TUP engine — no duplicate API calls, richer data access.
          </p>
        </div>
      )}
      <ol className="stack">
        <GetKey n={1} />
        <Step n={2} title={<>For <strong>Claude Desktop</strong>, add this to your MCP config file</>}>
          <p className="fine" style={{ overflowWrap: "anywhere" }}>
            macOS: ~/Library/Application Support/Claude/claude_desktop_config.json<br />
            Windows: %APPDATA%\Claude\claude_desktop_config.json
          </p>
          <CodeBlock code={paired ? MCP_CONFIG_CLAUDE_PAIRED : MCP_CONFIG_CLAUDE} />
        </Step>
        <Step n={3} title={<>For <strong>Claude Code</strong> (terminal), run {paired ? "these commands" : "this command"}</>}>
          <CodeBlock code={paired ? MCP_CONFIG_CLAUDE_CODE_PAIRED : MCP_CONFIG_CLAUDE_CODE} />
        </Step>
        <Step n={4} title="Restart Claude, then try asking:">
          <Prompt>
            {paired
              ? "\"Fetch AAPL's financials and run a TUP analysis — is it a good time to buy?\""
              : "\"Can you analyze whether AAPL is a good investment using the TUP calculator?\""}
          </Prompt>
        </Step>
      </ol>
    </div>
  );
}

/** For assistants whose MCP support is still rolling out. */
function LaterInstructions({ name, config, prompt }: { name: string; config: string; prompt: string }) {
  return (
    <div className="manual">
      <h2 className="title">{name}</h2>
      <div className="callout">
        <p className="prose">
          {name} is gradually rolling out MCP support. The configuration below will work once MCP is available in your {name} plan.
        </p>
      </div>
      <ol className="stack">
        <GetKey n={1} />
        <Step n={2} title={`Add the MCP server via ${name} settings`}><CodeBlock code={config} /></Step>
        <Step n={3} title={`Then ask ${name} to analyze a stock:`}><Prompt>&ldquo;{prompt}&rdquo;</Prompt></Step>
      </ol>
    </div>
  );
}

function Intro() {
  return (
    <div className="manual">
      <h1 className="title">Use TUP with Your AI Assistant</h1>
      <p className="prose">
        Connect the TUP Calculator to Claude, ChatGPT, or Gemini via MCP (Model Context Protocol).
        Once connected, your AI can fetch live financial data and run TUP analysis on any stock — just ask it.
      </p>
      <div>
        <h2 className="subhead">Tools</h2>
        <ol className="stack" style={{ marginTop: 8 }}>
          <Step n={1} title={<><strong>analyze_stock</strong> — Full TUP analysis: fetches data and calculates verdict, payback period, and year-by-year breakdown</>} />
          <Step n={2} title={<><strong>calculate_tup</strong> — Pure TUP calculation from data you provide (no API key needed — pair with the FMP MCP Server)</>} />
          <Step n={3} title={<><strong>search_tickers</strong> — Find ticker symbols by company name or partial match</>} />
        </ol>
      </div>
      <div className="callout">
        <h2 className="subhead">Requirements</h2>
        <ul className="prose bullets">
          <li>Node.js 18+ installed on your machine</li>
          <li>A free API key from <a href={FMP_DOCS} target="_blank" rel="noopener noreferrer">financialmodelingprep.com</a> (not needed if pairing with the FMP MCP Server)</li>
          <li>An AI client that supports MCP (Claude Desktop, Claude Code, or similar)</li>
        </ul>
      </div>
    </div>
  );
}

type Page = "intro" | "claude" | "chatgpt" | "gemini";

const PLATFORMS = [
  { id: "claude" as const, label: "Claude", content: <ClaudeInstructions /> },
  { id: "chatgpt" as const, label: "ChatGPT", content: <LaterInstructions name="ChatGPT" config={MCP_CONFIG_CHATGPT} prompt="Use the TUP calculator to evaluate whether MSFT is overvalued right now." /> },
  { id: "gemini" as const, label: "Gemini", content: <LaterInstructions name="Gemini" config={MCP_CONFIG_GEMINI} prompt="Analyze GOOGL stock using the TUP calculator — is it a good time to buy?" /> },
];

interface IntegrationGuideProps {
  machine: MachineState;
  marquee: ReactNode;
  onBack: () => void;
}

/** How to use the calculator from an AI assistant. */
export function IntegrationGuide({ machine, marquee, onBack }: IntegrationGuideProps) {
  const [page, setPage] = useState<Page>("intro");
  const single = machine.layout === "single";
  const pages = single ? [{ id: "intro" as const, label: "Start", content: <Intro /> }, ...PLATFORMS] : PLATFORMS;
  const screen = <Screen<Page> title="AI guide" pages={pages} page={page} onPageChange={setPage} />;
  return (
    <Machine
      {...machine}
      marquee={marquee}
      main={single ? screen : <Glass label="About the AI guide"><Intro /></Glass>}
      wing={single ? undefined : screen}
      deck={<Deck label="AI guide" buttons={[{ id: "back", label: "Back to the machine", icon: "home", onPress: onBack }]} />}
    />
  );
}
