/**
 * n8n API Client
 *
 * Handles all HTTP communication with the n8n REST API.
 * Supports both the public API (v1) and internal REST endpoints
 * for workflow execution.
 */

export interface N8nConfig {
  baseUrl: string;
  apiKey: string;
}

export interface N8nWorkflow {
  id: string;
  name: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  tags?: Array<{ id: string; name: string }>;
  nodes?: Array<{
    id: string;
    name: string;
    type: string;
    position: [number, number];
    parameters?: Record<string, unknown>;
  }>;
  connections?: Record<string, unknown>;
  settings?: Record<string, unknown>;
}

export interface N8nExecution {
  id: string;
  finished: boolean;
  mode: string;
  startedAt: string;
  stoppedAt?: string;
  workflowId: string;
  status: string;
  data?: Record<string, unknown>;
  workflowData?: {
    id: string;
    name: string;
  };
}

export interface N8nExecutionResult {
  data: {
    resultData: {
      runData: Record<string, unknown>;
    };
  };
  finished: boolean;
  mode: string;
  startedAt: string;
  stoppedAt: string;
  status: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  nextCursor?: string;
}

export class N8nApiClient {
  private baseUrl: string;
  private apiKey: string;

  constructor(config: N8nConfig) {
    // Remove trailing slash
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.apiKey = config.apiKey;
  }

  // ─── Private Helpers ──────────────────────────────────────────────

  private get headers(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      Accept: "application/json",
      "X-N8N-API-KEY": this.apiKey,
    };
  }

  private async request<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;

    const response = await fetch(url, {
      ...options,
      headers: {
        ...this.headers,
        ...(options.headers as Record<string, string>),
      },
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(
        `n8n API error (${response.status} ${response.statusText}): ${errorBody}`
      );
    }

    // Some endpoints return 204 No Content
    if (response.status === 204) {
      return undefined as T;
    }

    return response.json() as Promise<T>;
  }

  // ─── Workflow Operations ──────────────────────────────────────────

  /**
   * List all workflows with optional filtering
   */
  async listWorkflows(options?: {
    active?: boolean;
    tags?: string;
    limit?: number;
    cursor?: string;
  }): Promise<PaginatedResponse<N8nWorkflow>> {
    const params = new URLSearchParams();
    if (options?.active !== undefined)
      params.set("active", String(options.active));
    if (options?.tags) params.set("tags", options.tags);
    if (options?.limit) params.set("limit", String(options.limit));
    if (options?.cursor) params.set("cursor", options.cursor);

    const query = params.toString();
    return this.request<PaginatedResponse<N8nWorkflow>>(
      `/api/v1/workflows${query ? `?${query}` : ""}`
    );
  }

  /**
   * Get a single workflow by ID
   */
  async getWorkflow(workflowId: string): Promise<N8nWorkflow> {
    return this.request<N8nWorkflow>(`/api/v1/workflows/${workflowId}`);
  }

  /**
   * Create a new workflow
   */
  async createWorkflow(
    workflow: Partial<N8nWorkflow>
  ): Promise<N8nWorkflow> {
    return this.request<N8nWorkflow>("/api/v1/workflows", {
      method: "POST",
      body: JSON.stringify(workflow),
    });
  }

  /**
   * Update an existing workflow
   */
  async updateWorkflow(
    workflowId: string,
    workflow: Partial<N8nWorkflow>
  ): Promise<N8nWorkflow> {
    return this.request<N8nWorkflow>(`/api/v1/workflows/${workflowId}`, {
      method: "PUT",
      body: JSON.stringify(workflow),
    });
  }

  /**
   * Delete a workflow
   */
  async deleteWorkflow(workflowId: string): Promise<void> {
    await this.request<void>(`/api/v1/workflows/${workflowId}`, {
      method: "DELETE",
    });
  }

  /**
   * Activate a workflow
   */
  async activateWorkflow(workflowId: string): Promise<N8nWorkflow> {
    return this.request<N8nWorkflow>(`/api/v1/workflows/${workflowId}/activate`, {
      method: "POST",
    });
  }

  /**
   * Deactivate a workflow
   */
  async deactivateWorkflow(workflowId: string): Promise<N8nWorkflow> {
    return this.request<N8nWorkflow>(
      `/api/v1/workflows/${workflowId}/deactivate`,
      { method: "POST" }
    );
  }

  // ─── Execution Operations ─────────────────────────────────────────

  /**
   * Execute a workflow using the internal REST endpoint.
   * Note: The public API doesn't have a direct "run workflow" endpoint,
   * so we use the internal /rest/workflows/{id}/run endpoint.
   */
  async executeWorkflow(
    workflowId: string,
    data?: Record<string, unknown>
  ): Promise<N8nExecutionResult> {
    return this.request<N8nExecutionResult>(
      `/rest/workflows/${workflowId}/run`,
      {
        method: "POST",
        body: JSON.stringify({
          workflowData: { id: workflowId },
          ...(data ? { runData: data } : {}),
        }),
      }
    );
  }

  /**
   * Execute a workflow via its webhook trigger URL.
   * This is the recommended way to trigger workflows externally.
   */
  async executeWorkflowViaWebhook(
    webhookPath: string,
    data?: Record<string, unknown>,
    method: "GET" | "POST" = "POST"
  ): Promise<unknown> {
    const url = `${this.baseUrl}/webhook/${webhookPath}`;
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      ...(method === "POST" && data ? { body: JSON.stringify(data) } : {}),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(
        `Webhook execution failed (${response.status}): ${errorBody}`
      );
    }

    const contentType = response.headers.get("content-type");
    if (contentType?.includes("application/json")) {
      return response.json();
    }
    return response.text();
  }

  /**
   * List executions with optional filtering
   */
  async listExecutions(options?: {
    workflowId?: string;
    status?: "error" | "success" | "waiting";
    limit?: number;
    cursor?: string;
    includeData?: boolean;
  }): Promise<PaginatedResponse<N8nExecution>> {
    const params = new URLSearchParams();
    if (options?.workflowId) params.set("workflowId", options.workflowId);
    if (options?.status) params.set("status", options.status);
    if (options?.limit) params.set("limit", String(options.limit));
    if (options?.cursor) params.set("cursor", options.cursor);
    if (options?.includeData) params.set("includeData", "true");

    const query = params.toString();
    return this.request<PaginatedResponse<N8nExecution>>(
      `/api/v1/executions${query ? `?${query}` : ""}`
    );
  }

  /**
   * Get a single execution by ID
   */
  async getExecution(
    executionId: string,
    includeData = false
  ): Promise<N8nExecution> {
    const params = includeData ? "?includeData=true" : "";
    return this.request<N8nExecution>(
      `/api/v1/executions/${executionId}${params}`
    );
  }

  /**
   * Delete an execution
   */
  async deleteExecution(executionId: string): Promise<void> {
    await this.request<void>(`/api/v1/executions/${executionId}`, {
      method: "DELETE",
    });
  }

  // ─── Tags ─────────────────────────────────────────────────────────

  /**
   * List all tags
   */
  async listTags(): Promise<PaginatedResponse<{ id: string; name: string }>> {
    return this.request<PaginatedResponse<{ id: string; name: string }>>(
      "/api/v1/tags"
    );
  }

  // ─── Health / Info ────────────────────────────────────────────────

  /**
   * Check if the n8n instance is reachable
   */
  async healthCheck(): Promise<{ status: string }> {
    try {
      // Try fetching workflows with limit 1 to verify connectivity
      await this.listWorkflows({ limit: 1 });
      return { status: "ok" };
    } catch (error) {
      return {
        status: `error: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }
}
