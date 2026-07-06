import type { Assignee, BaseTask, RawTask, RawTasksResponse, Task, TaskMeta, TaskStatus, TasksPage } from "../types/task";

/**
 * Normalization policy for messy backend data (see mock-server/server.js).
 * The rule throughout this file is: never throw, never drop a record, and
 * never let a bad field silently corrupt the rest of the object. When a
 * value can't be trusted we fall back to an explicit, documented default
 * and (where useful) keep the original raw value around instead of
 * discarding it.
 */

const KNOWN_STATUS_KEYS: Record<string, TaskStatus> = {
  todo: "todo",
  in_progress: "in_progress",
  inprogress: "in_progress",
  done: "done",
  qa: "qa",
  blocked: "blocked",
};

const KNOWN_TASK_TYPES = new Set(["image", "audio", "text"]);

let fallbackIdCounter = 0;

/**
 * Folds every casing/spelling variant the mock sends ("InProgress", "QA",
 * "BLOCKED", ...) into the canonical `TaskStatus` enum. Anything we don't
 * recognize becomes `"unknown"` -- a real, renderable status -- rather than
 * being coerced into a wrong bucket or thrown away. The original string is
 * returned alongside it so the UI/debugging tools can still show exactly
 * what the backend sent.
 */
export function normalizeStatus(raw: unknown): { status: TaskStatus; rawStatus: string } {
  const rawStatus = typeof raw === "string" ? raw : String(raw ?? "");
  const key = rawStatus.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const status = KNOWN_STATUS_KEYS[key] ?? "unknown";
  return { status, rawStatus };
}

/** Narrows `type` to the known literal union, or `undefined` if it isn't one of the types we model. */
export function normalizeTaskType(raw: unknown): "image" | "audio" | "text" | undefined {
  if (typeof raw === "string" && KNOWN_TASK_TYPES.has(raw)) {
    return raw as "image" | "audio" | "text";
  }
  return undefined;
}

/**
 * `assignee` is either a well-formed `{ id, name }` object or `null`
 * (unassigned). Anything else (missing fields, wrong types) is treated as
 * "we can't trust this assignment" and normalized to `null` rather than
 * rendering a broken user chip.
 */
export function normalizeAssignee(raw: unknown): Assignee | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "object") return null;
  const candidate = raw as { id?: unknown; name?: unknown };
  if (typeof candidate.id === "string" && typeof candidate.name === "string") {
    return { id: candidate.id, name: candidate.name };
  }
  return null;
}

/** Coerces the sometimes-a-string count into a finite number, defaulting to 0 for anything unparsable. */
export function normalizeAnnotationCount(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

/**
 * Accepts either an epoch-ms number or an ISO string and returns epoch ms.
 * A value that is neither, or an ISO string that fails to parse, falls back
 * to `0` (the epoch) rather than `Date.now()`. That's a deliberate choice:
 * defaulting to "now" would make a task with a genuinely broken timestamp
 * look freshly updated and float to the top of a "most recently updated"
 * sort. Falling back to `0` makes the bad data visually obvious (it sinks
 * to the bottom) instead of quietly lying about recency.
 */
export function normalizeTimestamp(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

function normalizeMeta(raw: unknown): TaskMeta {
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    return raw as TaskMeta;
  }
  return {};
}

function nextFallbackId(): string {
  fallbackIdCounter += 1;
  return `unknown-id-${fallbackIdCounter}`;
}

/**
 * Turns one raw payload item into a `Task`. Accepts `unknown` because the
 * network boundary should never be assumed to match our types -- everything
 * is checked before it's trusted.
 */
export function normalizeTask(raw: unknown): Task {
  const source: RawTask = typeof raw === "object" && raw !== null ? (raw as RawTask) : {};

  // id/title are always present in the mock, but a missing/blank value here
  // would otherwise produce an unusable entity-adapter key or a blank row,
  // so we fall back rather than propagate garbage.
  const id = typeof source.id === "string" && source.id.length > 0 ? source.id : nextFallbackId();
  const title = typeof source.title === "string" && source.title.length > 0 ? source.title : "Untitled task";

  const { status, rawStatus } = normalizeStatus(source.status);
  const assignee = normalizeAssignee(source.assignee);
  const annotationCount = normalizeAnnotationCount(source.annotationCount);
  const updatedAt = normalizeTimestamp(source.updatedAt);
  const meta = normalizeMeta(source.meta);

  const base: BaseTask = { id, title, status, rawStatus, assignee, annotationCount, updatedAt, meta };

  const knownType = normalizeTaskType(source.type);
  if (knownType) {
    return { ...base, type: knownType };
  }

  return {
    ...base,
    type: "unknown",
    rawType: typeof source.type === "string" ? source.type : String(source.type),
  };
}

/** Normalizes the `{ page, pageSize, total, items }` envelope returned by `GET /api/tasks`. */
export function normalizeTasksResponse(raw: unknown): TasksPage {
  const source: RawTasksResponse = typeof raw === "object" && raw !== null ? (raw as RawTasksResponse) : {};

  const page = typeof source.page === "number" && Number.isFinite(source.page) ? source.page : 1;
  const pageSize = typeof source.pageSize === "number" && Number.isFinite(source.pageSize) ? source.pageSize : 20;
  const total = typeof source.total === "number" && Number.isFinite(source.total) ? source.total : 0;
  const items = Array.isArray(source.items) ? source.items.map((item) => normalizeTask(item)) : [];

  return { page, pageSize, total, items };
}
