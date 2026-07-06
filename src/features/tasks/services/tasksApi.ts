import { API_BASE_URL, DEFAULT_PAGE_SIZE } from "@/constants/config";
import { normalizeTask, normalizeTasksResponse } from "../utils/normalize";
import type { Task, TasksPage } from "../types/task";

export class TaskNotFoundError extends Error {
  constructor(id: string) {
    super(`Task ${id} not found`);
    this.name = "TaskNotFoundError";
  }
}

/** Fetches one server-paginated page of tasks and normalizes it. Note: the mock ignores type/status query params (see appendix), so filtering happens client-side over whatever has been loaded. */
export async function fetchTasksPage(
  page: number,
  pageSize: number = DEFAULT_PAGE_SIZE,
): Promise<TasksPage> {
  const url = new URL("/api/tasks", API_BASE_URL);
  url.searchParams.set("page", String(page));
  url.searchParams.set("pageSize", String(pageSize));

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Failed to load tasks (page ${page}): ${res.status} ${res.statusText}`);
  }
  const json: unknown = await res.json();
  return normalizeTasksResponse(json);
}

/** Fetches a single task by id, used both for the detail panel and to backfill tasks referenced by realtime events we haven't loaded yet. */
export async function fetchTaskById(id: string): Promise<Task> {
  const res = await fetch(`${API_BASE_URL}/api/tasks/${encodeURIComponent(id)}`);
  if (res.status === 404) {
    throw new TaskNotFoundError(id);
  }
  if (!res.ok) {
    throw new Error(`Failed to load task ${id}: ${res.status} ${res.statusText}`);
  }
  const json: unknown = await res.json();
  return normalizeTask(json);
}

export function buildSummaryStreamUrl(id: string): string {
  return `${API_BASE_URL}/api/tasks/${encodeURIComponent(id)}/summary`;
}
