import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

export function registerResources(server: McpServer, baseUrl: string) {
  server.resource("n8n-info", "n8n://info", async (uri) => ({
    contents: [
      {
        uri: uri.href,
        mimeType: "text/plain",
        text: [
          "n8n MCP Server",
          "==============",
          "",
          `Connected to: ${baseUrl}`,
          "",
          "Available Tools:",
          "  • list_workflows      - List all workflows",
          "  • get_workflow         - Get workflow details",
          "  • create_workflow      - Create a new workflow",
          "  • update_workflow      - Update an existing workflow",
          "  • delete_workflow      - Delete a workflow",
          "  • activate_workflow    - Activate a workflow",
          "  • deactivate_workflow  - Deactivate a workflow",
          "  • execute_workflow     - Run a workflow directly",
          "  • execute_workflow_via_webhook - Trigger via webhook",
          "  • list_executions      - List execution history",
          "  • get_execution        - Get execution details",
          "  • delete_execution     - Delete an execution",
          "  • list_tags            - List all tags",
          "  • health_check         - Check n8n connectivity",
        ].join("\n"),
      },
    ],
  }));
}
