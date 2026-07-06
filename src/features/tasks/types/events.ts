/**
 * Shapes for the WebSocket event stream (see mock-server/server.js `wss.on("connection", ...)`).
 * Payload fields are typed `unknown` where the backend reuses the same messy
 * status/assignee values as the REST payload, so they go through the same
 * normalizers before touching state.
 */

export interface RawTaskUpdatedEvent {
  kind: "task.updated";
  payload: {
    id: unknown;
    status: unknown;
    updatedAt: unknown;
  };
}

export interface RawTaskAssignedEvent {
  kind: "task.assigned";
  payload: {
    id: unknown;
    assignee: unknown;
  };
}

export interface RawAnnotationCreatedEvent {
  kind: "annotation.created";
  payload: {
    taskId: unknown;
    by: unknown;
    at: unknown;
  };
}

export type RawWsEvent =
  | RawTaskUpdatedEvent
  | RawTaskAssignedEvent
  | RawAnnotationCreatedEvent;

const KNOWN_KINDS = new Set<string>([
  "task.updated",
  "task.assigned",
  "annotation.created",
]);

/**
 * Type guard for parsed WS JSON. The stream is a black box at runtime (it's
 * `JSON.parse`'d text), so we verify shape before trusting `kind` as a
 * discriminant. Unknown/malformed messages are rejected here rather than
 * crashing the socket handler.
 */
export function isRawWsEvent(value: unknown): value is RawWsEvent {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as { kind?: unknown; payload?: unknown };
  return (
    typeof candidate.kind === "string" &&
    KNOWN_KINDS.has(candidate.kind) &&
    typeof candidate.payload === "object" &&
    candidate.payload !== null
  );
}
