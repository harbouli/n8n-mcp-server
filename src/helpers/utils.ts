export function handleToolError(operation: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return {
    content: [{ type: "text" as const, text: `Error ${operation}: ${message}` }],
    isError: true,
  };
}

export function safeJsonParse(input: string, fieldName: string): unknown {
  try {
    return JSON.parse(input);
  } catch {
    throw new Error(`Invalid JSON in "${fieldName}": ${input.slice(0, 100)}`);
  }
}
