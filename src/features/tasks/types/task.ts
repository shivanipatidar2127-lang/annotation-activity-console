/**
 * Domain model for the annotation console.
 *
 * The mock backend returns messy, inconsistent data on purpose (see
 * mock-server/server.js). These types describe the CLEAN, normalized shape
 * that the rest of the app is allowed to depend on. Anything that comes
 * from the network must go through `normalize.ts` before it is allowed to
 * take on these types.
 */

/** Canonical task type. `unknown` covers values the backend didn't declare to us (e.g. "video"). */
export type TaskType = "image" | "audio" | "text" | "unknown";

/**
 * Canonical status enum. The backend sends inconsistent casing/spelling
 * ("in_progress", "InProgress", "QA", "BLOCKED", ...). Everything is folded
 * into this fixed set. `unknown` is a real member, not an error case: a
 * status we can't recognize is still a status, and we'd rather show
 * "unknown" in the UI than throw the task away.
 */
export type TaskStatus =
  | "todo"
  | "in_progress"
  | "blocked"
  | "qa"
  | "done"
  | "unknown";

export const TASK_STATUSES: readonly TaskStatus[] = [
  "todo",
  "in_progress",
  "blocked",
  "qa",
  "done",
  "unknown",
];

export const TASK_TYPES: readonly TaskType[] = ["image", "audio", "text", "unknown"];

export interface Assignee {
  id: string;
  name: string;
}

/** Free-form metadata bag the backend attaches to some tasks. Kept as unknown-valued record on purpose: we don't have a contract for its shape. */
export type TaskMeta = Record<string, unknown>;

/**
 * Fields shared by every task regardless of type. `type` is intentionally
 * omitted here so each member of the `Task` union can redeclare it as a
 * literal, which is what makes `Task` a discriminated union.
 */
export interface BaseTask {
  id: string;
  title: string;
  status: TaskStatus;
  /** Original status string exactly as the backend sent it, kept for debugging/audit; never used for logic. */
  rawStatus: string;
  assignee: Assignee | null;
  annotationCount: number;
  /** Normalized to epoch milliseconds regardless of whether the source was an ISO string or a number. */
  updatedAt: number;
  meta: TaskMeta;
}

export interface ImageTask extends BaseTask {
  type: "image";
}

export interface AudioTask extends BaseTask {
  type: "audio";
}

export interface TextTask extends BaseTask {
  type: "text";
}

/**
 * A task whose `type` the backend sent but that we don't model explicitly
 * (e.g. "video"). We keep the original string in `rawType` instead of
 * dropping the task or crashing, per the assignment's "don't silently drop
 * data" instruction.
 */
export interface UnknownTypeTask extends BaseTask {
  type: "unknown";
  rawType: string;
}

export type Task = ImageTask | AudioTask | TextTask | UnknownTypeTask;

/** Shape of a single task record as it actually arrives from the wire. Every field is `unknown`/loose on purpose -- this is the thing `normalizeTask` narrows away. */
export interface RawTask {
  id?: unknown;
  title?: unknown;
  type?: unknown;
  status?: unknown;
  assignee?: unknown;
  annotationCount?: unknown;
  updatedAt?: unknown;
  meta?: unknown;
}

export interface RawTasksResponse {
  page?: unknown;
  pageSize?: unknown;
  total?: unknown;
  items?: unknown;
}

export interface TasksPage {
  page: number;
  pageSize: number;
  total: number;
  items: Task[];
}
