/**
 * Mock server endpoints. Overridable via env for deployments where the mock
 * isn't on localhost:4000, but default to the addresses documented in the
 * assignment appendix so `npm run dev` works with zero configuration.
 */
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:4000/ws";

export const DEFAULT_PAGE_SIZE = 20;

export const TASKS_CACHE_KEY = "annotation-console:tasks-cache:v1";
