import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { N8nApiClient } from "../client/n8n-client.js";
import { formatExecution } from "../helpers/formatters.js";
import { handleToolError, safeJsonParse } from "../helpers/utils.js";
import {
  DEFAULT_EXECUTION_LIMIT,
  EXECUTION_RESULT_MAX_LENGTH,
  EXECUTION_DATA_MAX_LENGTH,
  LIMIT_MAX,
} from "../constants.js";

export function registerExecutionTools(server: McpServer, client: N8nApiClient) {
  server.registerTool(
    "execute_workflow",
    {
      description: "Execute (run) an n8n workflow directly via the internal REST API. The workflow must exist and be properly configured.",
      inputSchema: {
        workflowId: z.string().describe("The ID of the workflow to execute"),
        inputData: z
          .string()
          .optional()
          .describe("Optional JSON string of input data to pass to the workflow"),
      },
    },
    async ({ workflowId, inputData }) => {
      try {
        const data = inputData ? safeJsonParse(inputData, "inputData") as Record<string, unknown> : undefined;
        const result = await client.executeWorkflow(workflowId, data);

        const text = [
          "Workflow execution completed!",
          "",
          `Status: ${result.status === "success" ? "✅ Success" : `❌ ${result.status}`}`,
          `Finished: ${result.finished}`,
          `Started: ${result.startedAt}`,
          `Stopped: ${result.stoppedAt}`,
          "",
          "Result Data:",
          JSON.stringify(result.data?.resultData?.runData ?? {}, null, 2).slice(
            0,
            EXECUTION_RESULT_MAX_LENGTH
          ),
        ].join("\n");

        return { content: [{ type: "text", text }] };
      } catch (error) {
        return handleToolError("executing workflow", error);
      }
    }
  );

  server.registerTool(
    "execute_workflow_via_webhook",
    {
      description: "Execute an n8n workflow by calling its webhook trigger URL. The workflow must have a Webhook node as its trigger and be active.",
      inputSchema: {
        webhookPath: z
          .string()
          .describe(
            "The webhook path (the part after /webhook/). For example, if the webhook URL is http://n8n.example.com/webhook/my-hook, pass 'my-hook'"
          ),
        method: z
          .enum(["GET", "POST"])
          .optional()
          .describe("HTTP method to use (default: POST)"),
        data: z
          .string()
          .optional()
          .describe("JSON string of data to send in the request body (POST only)"),
      },
    },
    async ({ webhookPath, method, data }) => {
      try {
        const parsedData = data ? safeJsonParse(data, "data") as Record<string, unknown> : undefined;
        const result = await client.executeWorkflowViaWebhook(
          webhookPath,
          parsedData,
          method ?? "POST"
        );

        return {
          content: [
            {
              type: "text",
              text: `Webhook execution response:\n\n${typeof result === "string" ? result : JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return handleToolError("executing webhook", error);
      }
    }
  );

  server.registerTool(
    "list_executions",
    {
      description: "List workflow executions with optional filtering by workflow ID, status, or count.",
      inputSchema: {
        workflowId: z
          .string()
          .optional()
          .describe("Filter executions by workflow ID"),
        status: z
          .enum(["error", "success", "waiting"])
          .optional()
          .describe("Filter executions by status"),
        limit: z
          .number()
          .min(1)
          .max(LIMIT_MAX)
          .optional()
          .describe("Maximum number of executions to return (default: 20)"),
        includeData: z
          .boolean()
          .optional()
          .describe("Include full execution data in results (default: false)"),
      },
    },
    async ({ workflowId, status, limit, includeData }) => {
      try {
        const result = await client.listExecutions({
          workflowId,
          status,
          limit: limit ?? DEFAULT_EXECUTION_LIMIT,
          includeData: includeData ?? false,
        });
        const executions = result.data;

        if (executions.length === 0) {
          return {
            content: [
              { type: "text", text: "No executions found matching the criteria." },
            ],
          };
        }

        const formatted = executions.map(formatExecution).join("\n\n---\n\n");
        return {
          content: [
            {
              type: "text",
              text: `Found ${executions.length} execution(s):\n\n${formatted}`,
            },
          ],
        };
      } catch (error) {
        return handleToolError("listing executions", error);
      }
    }
  );

  server.registerTool(
    "get_execution",
    {
      description: "Get detailed information about a specific workflow execution, including full run data.",
      inputSchema: {
        executionId: z.string().describe("The ID of the execution to retrieve"),
        includeData: z
          .boolean()
          .optional()
          .describe("Include full execution data (default: true)"),
      },
    },
    async ({ executionId, includeData }) => {
      try {
        const exec = await client.getExecution(executionId, includeData ?? true);

        let text = formatExecution(exec);

        if (exec.data) {
          text += `\n\nExecution Data:\n${JSON.stringify(exec.data, null, 2).slice(0, EXECUTION_DATA_MAX_LENGTH)}`;
        }

        return { content: [{ type: "text", text }] };
      } catch (error) {
        return handleToolError("getting execution", error);
      }
    }
  );

  server.registerTool(
    "delete_execution",
    {
      description: "Delete a specific workflow execution from the history.",
      inputSchema: {
        executionId: z.string().describe("The ID of the execution to delete"),
      },
      annotations: {
        destructiveHint: true,
      },
    },
    async ({ executionId }) => {
      try {
        await client.deleteExecution(executionId);
        return {
          content: [
            {
              type: "text",
              text: `Execution ${executionId} deleted successfully.`,
            },
          ],
        };
      } catch (error) {
        return handleToolError("deleting execution", error);
      }
    }
  );
}
