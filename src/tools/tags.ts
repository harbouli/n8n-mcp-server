import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { N8nApiClient } from "../client/n8n-client.js";
import { handleToolError } from "../helpers/utils.js";

export function registerTagTools(server: McpServer, client: N8nApiClient, baseUrl: string) {
  server.registerTool(
    "list_tags",
    {
      description: "List all tags available in the n8n instance.",
    },
    async () => {
      try {
        const result = await client.listTags();
        const tags = result.data;

        if (tags.length === 0) {
          return {
            content: [{ type: "text", text: "No tags found in this n8n instance." }],
          };
        }

        const formatted = tags.map((t) => `• ${t.name} (ID: ${t.id})`).join("\n");
        return {
          content: [
            { type: "text", text: `Tags:\n\n${formatted}` },
          ],
        };
      } catch (error) {
        return handleToolError("listing tags", error);
      }
    }
  );

  server.registerTool(
    "health_check",
    {
      description: "Check the connection to the n8n instance and verify the API key is working.",
      annotations: {
        readOnlyHint: true,
      },
    },
    async () => {
      const result = await client.healthCheck();

      return {
        content: [
          {
            type: "text",
            text: [
              "n8n Connection Status",
              "─".repeat(30),
              `URL: ${baseUrl}`,
              `Status: ${result.status === "ok" ? "✅ Connected" : `❌ ${result.status}`}`,
            ].join("\n"),
          },
        ],
      };
    }
  );
}
