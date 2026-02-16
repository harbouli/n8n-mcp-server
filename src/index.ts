#!/usr/bin/env node

/**
 * n8n MCP Server
 *
 * A Model Context Protocol server that provides tools to interact
 * with n8n workflow automation platform. Supports listing, creating,
 * executing, and managing workflows and their executions.
 *
 * Configuration via environment variables:
 *   N8N_BASE_URL  - Base URL of your n8n instance (e.g., http://localhost:5678)
 *   N8N_API_KEY   - API key for authentication
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { N8nApiClient } from "./client/n8n-client.js";
import { registerWorkflowTools } from "./tools/workflows.js";
import { registerExecutionTools } from "./tools/executions.js";
import { registerTagTools } from "./tools/tags.js";
import { registerResources } from "./resources.js";

// ─── Configuration ────────────────────────────────────────────────

const N8N_BASE_URL = process.env.N8N_BASE_URL || "http://localhost:5678";
const N8N_API_KEY = process.env.N8N_API_KEY || "";

if (!N8N_API_KEY) {
  console.error(
    "⚠️  N8N_API_KEY environment variable is required.\n" +
    "   Generate one in n8n: Settings → API → Create API Key\n"
  );
  process.exit(1);
}

const client = new N8nApiClient({
  baseUrl: N8N_BASE_URL,
  apiKey: N8N_API_KEY,
});

// ─── Server Setup ─────────────────────────────────────────────────

const server = new McpServer({
  name: "n8n-mcp-server",
  version: "1.0.0",
});

// ─── Register Tools & Resources ──────────────────────────────────

registerWorkflowTools(server, client);
registerExecutionTools(server, client);
registerTagTools(server, client, N8N_BASE_URL);
registerResources(server, N8N_BASE_URL);

// ─── Start Server ───────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("🚀 n8n MCP Server running on stdio");
  console.error(`   Connected to: ${N8N_BASE_URL}`);
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
