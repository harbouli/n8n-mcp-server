import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { N8nApiClient } from "../client/n8n-client.js";
import { formatWorkflow } from "../helpers/formatters.js";
import { handleToolError, safeJsonParse } from "../helpers/utils.js";
import { DEFAULT_WORKFLOW_LIMIT, LIMIT_MAX } from "../constants.js";

export function registerWorkflowTools(server: McpServer, client: N8nApiClient) {
  server.registerTool(
    "list_workflows",
    {
      description: "List all n8n workflows. Optionally filter by active status or tags.",
      inputSchema: {
        active: z
          .boolean()
          .optional()
          .describe("Filter by active status (true = only active, false = only inactive)"),
        tags: z
          .string()
          .optional()
          .describe("Comma-separated tag names to filter by"),
        limit: z
          .number()
          .min(1)
          .max(LIMIT_MAX)
          .optional()
          .describe("Maximum number of workflows to return (default: 50)"),
      },
    },
    async ({ active, tags, limit }) => {
      try {
        const result = await client.listWorkflows({ active, tags, limit: limit ?? DEFAULT_WORKFLOW_LIMIT });
        const workflows = result.data;

        if (workflows.length === 0) {
          return {
            content: [{ type: "text", text: "No workflows found matching the criteria." }],
          };
        }

        const formatted = workflows.map(formatWorkflow).join("\n\n---\n\n");
        return {
          content: [
            {
              type: "text",
              text: `Found ${workflows.length} workflow(s):\n\n${formatted}`,
            },
          ],
        };
      } catch (error) {
        return handleToolError("listing workflows", error);
      }
    }
  );

  server.registerTool(
    "get_workflow",
    {
      description: "Get detailed information about a specific n8n workflow including its nodes and connections.",
      inputSchema: {
        workflowId: z.string().describe("The ID of the workflow to retrieve"),
      },
    },
    async ({ workflowId }) => {
      try {
        const wf = await client.getWorkflow(workflowId);

        const nodes =
          wf.nodes
            ?.map((n, i) => `  ${i + 1}. ${n.name} (${n.type})`)
            .join("\n") || "  No nodes";

        const text = [
          formatWorkflow(wf),
          "",
          "Nodes:",
          nodes,
          "",
          "Settings:",
          JSON.stringify(wf.settings || {}, null, 2),
        ].join("\n");

        return { content: [{ type: "text", text }] };
      } catch (error) {
        return handleToolError("getting workflow", error);
      }
    }
  );

  server.registerTool(
    "create_workflow",
    {
      description: "Create a new n8n workflow with the specified name and optional nodes configuration.",
      inputSchema: {
        name: z.string().describe("Name for the new workflow"),
        nodes: z
          .string()
          .optional()
          .describe(
            "JSON string of the nodes array. Each node needs: name, type, position, and parameters"
          ),
        connections: z
          .string()
          .optional()
          .describe("JSON string of the connections object"),
        settings: z
          .string()
          .optional()
          .describe("JSON string of workflow settings"),
        active: z
          .boolean()
          .optional()
          .describe("Whether to activate the workflow immediately (default: false)"),
      },
    },
    async ({ name, nodes, connections, settings, active }) => {
      try {
        const workflow: Record<string, unknown> = { name };

        if (nodes) {
          workflow.nodes = safeJsonParse(nodes, "nodes");
        }
        if (connections) {
          workflow.connections = safeJsonParse(connections, "connections");
        }
        if (settings) {
          workflow.settings = safeJsonParse(settings, "settings");
        }

        const created = await client.createWorkflow(workflow);

        if (active && created.id) {
          await client.activateWorkflow(created.id);
          created.active = true;
        }

        return {
          content: [
            {
              type: "text",
              text: `Workflow created successfully!\n\n${formatWorkflow(created)}`,
            },
          ],
        };
      } catch (error) {
        return handleToolError("creating workflow", error);
      }
    }
  );

  server.registerTool(
    "update_workflow",
    {
      description: "Update an existing n8n workflow's name, nodes, connections, or settings.",
      inputSchema: {
        workflowId: z.string().describe("The ID of the workflow to update"),
        name: z.string().optional().describe("New name for the workflow"),
        nodes: z.string().optional().describe("JSON string of the updated nodes array"),
        connections: z
          .string()
          .optional()
          .describe("JSON string of the updated connections object"),
        settings: z.string().optional().describe("JSON string of workflow settings"),
      },
    },
    async ({ workflowId, name, nodes, connections, settings }) => {
      try {
        const update: Record<string, unknown> = {};
        if (name) update.name = name;
        if (nodes) update.nodes = safeJsonParse(nodes, "nodes");
        if (connections) update.connections = safeJsonParse(connections, "connections");
        if (settings) update.settings = safeJsonParse(settings, "settings");

        const updated = await client.updateWorkflow(workflowId, update);
        return {
          content: [
            {
              type: "text",
              text: `Workflow updated successfully!\n\n${formatWorkflow(updated)}`,
            },
          ],
        };
      } catch (error) {
        return handleToolError("updating workflow", error);
      }
    }
  );

  server.registerTool(
    "delete_workflow",
    {
      description: "Permanently delete an n8n workflow. This action cannot be undone.",
      inputSchema: {
        workflowId: z.string().describe("The ID of the workflow to delete"),
      },
      annotations: {
        destructiveHint: true,
      },
    },
    async ({ workflowId }) => {
      try {
        await client.deleteWorkflow(workflowId);
        return {
          content: [
            { type: "text", text: `Workflow ${workflowId} deleted successfully.` },
          ],
        };
      } catch (error) {
        return handleToolError("deleting workflow", error);
      }
    }
  );

  server.registerTool(
    "activate_workflow",
    {
      description: "Activate an n8n workflow so it responds to triggers.",
      inputSchema: {
        workflowId: z.string().describe("The ID of the workflow to activate"),
      },
    },
    async ({ workflowId }) => {
      try {
        const wf = await client.activateWorkflow(workflowId);
        return {
          content: [
            {
              type: "text",
              text: `Workflow activated!\n\n${formatWorkflow(wf)}`,
            },
          ],
        };
      } catch (error) {
        return handleToolError("activating workflow", error);
      }
    }
  );

  server.registerTool(
    "deactivate_workflow",
    {
      description: "Deactivate an n8n workflow so it stops responding to triggers.",
      inputSchema: {
        workflowId: z.string().describe("The ID of the workflow to deactivate"),
      },
    },
    async ({ workflowId }) => {
      try {
        const wf = await client.deactivateWorkflow(workflowId);
        return {
          content: [
            {
              type: "text",
              text: `Workflow deactivated.\n\n${formatWorkflow(wf)}`,
            },
          ],
        };
      } catch (error) {
        return handleToolError("deactivating workflow", error);
      }
    }
  );
}
