#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { audit, DEFAULT_DIRECTIONS, DEFAULT_WIDTHS } from "./audit.js";

const server = new McpServer({ name: "web-quality-mcp", version: "0.1.0" });
let running = false;
server.registerTool("audit_local_ui", {
  title: "Audit local web UI",
  description: "Check a developer-owned local page for responsive overflow, clipping, and automated accessibility issues across LTR and RTL. Does not crawl, click, or submit forms.",
  inputSchema: {
    url: z.string().url().describe("HTTP(S) loopback URL of a page you own"),
    widths: z.array(z.number().int().min(240).max(1920)).min(1).max(4).default([...DEFAULT_WIDTHS]),
    directions: z.array(z.enum(DEFAULT_DIRECTIONS)).min(1).max(2).default([...DEFAULT_DIRECTIONS]),
    height: z.number().int().min(320).max(1440).default(900)
  },
  annotations: {readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false}
}, async args => {
  if (running) return {isError: true, content: [{type: "text", text: "Another UI audit is running; retry after it completes."}]};
  running = true;
  try {
    const result = await audit(args);
    return {content: [{type: "text", text: JSON.stringify(result, null, 2)}], structuredContent: result};
  } catch {
    return {isError: true, content: [{type: "text", text: "Unable to audit the local page. Check the URL, Chromium installation, and dimensions."}]};
  } finally {
    running = false;
  }
});
await server.connect(new StdioServerTransport());
