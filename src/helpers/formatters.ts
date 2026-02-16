import type { N8nWorkflow, N8nExecution } from "../client/n8n-client.js";

export function formatWorkflow(wf: N8nWorkflow): string {
  const tags = wf.tags?.map((t) => t.name).join(", ") || "none";
  const nodeCount = wf.nodes?.length ?? "unknown";
  return [
    `ID: ${wf.id}`,
    `Name: ${wf.name}`,
    `Active: ${wf.active ? "✅ Yes" : "❌ No"}`,
    `Tags: ${tags}`,
    `Nodes: ${nodeCount}`,
    `Created: ${wf.createdAt}`,
    `Updated: ${wf.updatedAt}`,
  ].join("\n");
}

export function formatExecution(exec: N8nExecution): string {
  const statusIcon =
    exec.status === "success"
      ? "✅"
      : exec.status === "error"
        ? "❌"
        : "⏳";
  return [
    `Execution ID: ${exec.id}`,
    `Status: ${statusIcon} ${exec.status}`,
    `Mode: ${exec.mode}`,
    `Workflow ID: ${exec.workflowId}`,
    exec.workflowData ? `Workflow: ${exec.workflowData.name}` : null,
    `Started: ${exec.startedAt}`,
    exec.stoppedAt ? `Stopped: ${exec.stoppedAt}` : "Still running...",
  ]
    .filter(Boolean)
    .join("\n");
}
