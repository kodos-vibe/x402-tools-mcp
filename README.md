# x402 Tools — MCP Server

Private web tools for AI agents via [x402](https://www.x402.org/) micropayments. Zero logging, no API keys, no human signup.

## Tools

| Tool | Description | Cost |
|------|------------|------|
| `web_search` | Private web search across multiple engines | $0.002/query |
| `web_scrape` | Extract readable content from any URL | $0.005/page |
| `screenshot` | Take a screenshot of any URL | $0.002/shot |

All payments are in USDC on Base, settled on-chain.

## Quick Start

### 1. Get a Base wallet with USDC

You need an EVM private key with some USDC on Base. Even $1 gets you hundreds of queries.

### 2. Configure your MCP client

Add to your MCP config (e.g. Claude Desktop `claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "x402-tools": {
      "command": "npx",
      "args": ["-y", "@x402/tools-mcp"],
      "env": {
        "X402_PRIVATE_KEY": "0xYOUR_PRIVATE_KEY_HERE"
      }
    }
  }
}
```

Or use a key file:

```json
{
  "env": {
    "X402_KEY_FILE": "/path/to/your/key.txt"
  }
}
```

### 3. Use the tools

Ask your AI agent to search, scrape, or screenshot — it will use the tools automatically.

## Tool Details

### web_search
- **query** (required): Search query string
- **count** (optional, 1-20, default 10): Number of results
- **offset** (optional, default 0): Pagination offset

### web_scrape
- **url** (required): URL to scrape
- **format** (optional): `"markdown"` or `"text"` (default: markdown)
- **includeLinks** (optional, default true): Include links in output
- **timeout** (optional, default 30000): Timeout in ms

### screenshot
- **url** (required): URL to screenshot
- **format** (optional): `"png"` or `"jpeg"` (default: png)
- **width** (optional, default 1280): Viewport width
- **height** (optional, default 720): Viewport height
- **fullPage** (optional, default false): Capture full page
- **quality** (optional, default 80): JPEG quality

## License

MIT
