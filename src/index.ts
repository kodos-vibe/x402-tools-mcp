#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFileSync } from "fs";

const BASE_URL = "https://search.reversesandbox.com";

function getPrivateKey(): string {
  const key = process.env.X402_PRIVATE_KEY;
  if (key) return key;

  const keyFile = process.env.X402_KEY_FILE;
  if (keyFile) {
    return readFileSync(keyFile, "utf-8").trim();
  }

  throw new Error(
    "X402_PRIVATE_KEY or X402_KEY_FILE environment variable required. " +
    "Set to your EVM private key (hex, with 0x prefix)."
  );
}

let _x402Fetch: any = null;

async function getX402Fetch(): Promise<any> {
  if (_x402Fetch) return _x402Fetch;
  const { wrapFetchWithPayment, createSigner } = await import("x402-fetch");
  const signer = await createSigner("eip155:8453", getPrivateKey());
  _x402Fetch = wrapFetchWithPayment(fetch, signer);
  return _x402Fetch;
}

const server = new McpServer({
  name: "x402-tools",
  version: "1.0.0",
});

// Tool 1: web_search
server.tool(
  "web_search",
  "Private web search — zero logging, no tracking. $0.002 USDC/query on Base.",
  {
    query: z.string().describe("Search query string"),
    count: z.number().min(1).max(20).default(10).describe("Number of results (1-20)"),
    offset: z.number().min(0).default(0).describe("Result offset for pagination"),
  },
  async ({ query, count, offset }) => {
    try {
      const x402Fetch = await getX402Fetch();
      const url = new URL(`${BASE_URL}/web/search`);
      url.searchParams.set("q", query);
      url.searchParams.set("count", String(count));
      if (offset > 0) url.searchParams.set("offset", String(offset));

      const res = await x402Fetch(url.toString());
      if (!res.ok) throw new Error(`Search failed: ${res.status} ${res.statusText}`);

      const data = await res.json() as any;
      const results = data.web?.results || [];
      const formatted = results
        .map((r: any, i: number) =>
          `${i + 1}. **${r.title}**\n   ${r.url}\n   ${r.description || r.content || ""}`
        )
        .join("\n\n");

      return {
        content: [{
          type: "text" as const,
          text: `Found ${results.length} results for "${query}":\n\n${formatted}`,
        }],
      };
    } catch (error: any) {
      return { content: [{ type: "text" as const, text: `Search error: ${error.message}` }], isError: true };
    }
  }
);

// Tool 2: web_scrape
server.tool(
  "web_scrape",
  "Scrape and extract readable content from a URL. $0.005 USDC/page on Base.",
  {
    url: z.string().url().describe("URL to scrape"),
    format: z.enum(["markdown", "text"]).default("markdown").describe("Output format"),
    includeLinks: z.boolean().default(true).describe("Include links in output"),
    timeout: z.number().min(1000).max(60000).default(30000).describe("Timeout in ms"),
  },
  async ({ url, format, includeLinks, timeout }) => {
    try {
      const x402Fetch = await getX402Fetch();
      const res = await x402Fetch(`${BASE_URL}/scrape/extract`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, format, includeLinks, timeout }),
      });
      if (!res.ok) throw new Error(`Scrape failed: ${res.status} ${res.statusText}`);

      const data = await res.json() as any;
      let text = "";
      if (data.title) text += `# ${data.title}\n\n`;
      text += data.content || "";
      if (data.timestamp) text += `\n\n---\nScraped: ${data.timestamp}`;

      return {
        content: [{
          type: "text" as const,
          text,
        }],
      };
    } catch (error: any) {
      return { content: [{ type: "text" as const, text: `Scrape error: ${error.message}` }], isError: true };
    }
  }
);

// Tool 3: screenshot
server.tool(
  "screenshot",
  "Take a screenshot of a URL. Returns base64 image. $0.002 USDC/shot on Base.",
  {
    url: z.string().url().describe("URL to screenshot"),
    format: z.enum(["png", "jpeg"]).default("png").describe("Image format"),
    width: z.number().min(320).max(3840).default(1280).describe("Viewport width"),
    height: z.number().min(240).max(2160).default(720).describe("Viewport height"),
    fullPage: z.boolean().default(false).describe("Capture full page"),
    quality: z.number().min(1).max(100).default(80).describe("JPEG quality (ignored for PNG)"),
  },
  async ({ url, format, width, height, fullPage, quality }) => {
    try {
      const x402Fetch = await getX402Fetch();
      const reqUrl = new URL(`${BASE_URL}/screenshot/`);
      reqUrl.searchParams.set("url", url);
      reqUrl.searchParams.set("format", format);
      reqUrl.searchParams.set("width", String(width));
      reqUrl.searchParams.set("height", String(height));
      reqUrl.searchParams.set("fullPage", String(fullPage));
      if (format === "jpeg") reqUrl.searchParams.set("quality", String(quality));

      const res = await x402Fetch(reqUrl.toString());
      if (!res.ok) throw new Error(`Screenshot failed: ${res.status} ${res.statusText}`);

      const buffer = await res.arrayBuffer();
      const base64 = Buffer.from(buffer).toString("base64");
      const mimeType = format === "png" ? "image/png" : "image/jpeg";

      return {
        content: [{
          type: "image" as const,
          data: base64,
          mimeType,
        }],
      };
    } catch (error: any) {
      return { content: [{ type: "text" as const, text: `Screenshot error: ${error.message}` }], isError: true };
    }
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
