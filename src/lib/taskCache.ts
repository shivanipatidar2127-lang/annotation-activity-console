import localforage from "localforage";
import { TASKS_CACHE_KEY } from "@/constants/config";
import type { Task } from "@/features/tasks/types/task";

/**
 * Client-side cache of the most recently loaded task list, per assignment
 * requirement #6. Only ever read/written from client components (inside
 * `useEffect`), so this never runs during SSR where IndexedDB doesn't exist.
 */
const store = localforage.createInstance({
  name: "annotation-console",
  storeName: "tasks_cache",
});

interface CachedTasksPayload {
  tasks: Task[];
  cachedAt: number;
}

export interface CachedTasks {
  tasks: Task[];
  cachedAt: number;
}

/** Reads the cached list, if any. Never throws: a corrupted cache or unavailable storage (e.g. private browsing) is treated as a cache miss, not an error. */
export async function loadCachedTasks(): Promise<CachedTasks | null> {
  try {
    const payload = await store.getItem<CachedTasksPayload>(TASKS_CACHE_KEY);
    if (!payload || !Array.isArray(payload.tasks) || typeof payload.cachedAt !== "number") {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * Writes the current task list to IndexedDB without blocking the main
 * thread. `requestIdleCallback` defers the JSON serialization work (which
 * for a large list is the actual synchronous cost, not the IndexedDB
 * transaction itself, which is already async) until the browser is idle.
 * Falls back to a macrotask on environments without it (e.g. jsdom in
 * tests, some Safari versions).
 */
export function saveCachedTasksInBackground(tasks: Task[]): void {
  const write = () => {
    store.setItem<CachedTasksPayload>(TASKS_CACHE_KEY, { tasks, cachedAt: Date.now() }).catch(() => {
      // Best-effort cache: a failed write must never affect the live UI.
    });
  };

  if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(write, { timeout: 2000 });
  } else {
    setTimeout(write, 0);
  }
}
