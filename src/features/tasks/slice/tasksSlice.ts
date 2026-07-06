import { createAsyncThunk, createEntityAdapter, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { DEFAULT_PAGE_SIZE } from "@/constants/config";
import { loadCachedTasks, saveCachedTasksInBackground } from "@/lib/taskCache";
import { fetchTaskById as fetchTaskByIdApi, fetchTasksPage as fetchTasksPageApi } from "../services/tasksApi";
import { normalizeAssignee, normalizeStatus, normalizeTimestamp } from "../utils/normalize";
import type { Task, TaskStatus, TaskType } from "../types/task";
import type { RootState } from "@/store";

export type WsConnectionStatus = "idle" | "connecting" | "open" | "reconnecting" | "closed";
export type TasksDataSource = "none" | "cache" | "network";
export type TaskTypeFilter = "all" | TaskType;
export type TaskStatusFilter = "all" | TaskStatus;
export type TasksSortBy = "updatedAt" | "title";
export type SortDirection = "asc" | "desc";

export interface TasksFilters {
  search: string;
  type: TaskTypeFilter;
  status: TaskStatusFilter;
  sortBy: TasksSortBy;
  sortDir: SortDirection;
}

const tasksAdapter = createEntityAdapter<Task>({
  sortComparer: (a, b) => b.updatedAt - a.updatedAt,
});

interface TasksExtraState {
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  page: number;
  pageSize: number;
  total: number;
  wsStatus: WsConnectionStatus;
  selectedTaskId: string | null;
  dataSource: TasksDataSource;
  isRevalidating: boolean;
  cachedAt: number | null;
  filters: TasksFilters;
}

const initialState = tasksAdapter.getInitialState<TasksExtraState>({
  status: "idle",
  error: null,
  page: 0,
  pageSize: DEFAULT_PAGE_SIZE,
  total: 0,
  wsStatus: "idle",
  selectedTaskId: null,
  dataSource: "none",
  isRevalidating: false,
  cachedAt: null,
  filters: {
    search: "",
    type: "all",
    status: "all",
    sortBy: "updatedAt",
    sortDir: "desc",
  },
});

/** Reads the IndexedDB cache written by a previous session. Dispatched once, before the first network fetch, so the UI has something to show immediately on reload. */
export const hydrateTasksFromCache = createAsyncThunk("tasks/hydrateFromCache", async () => {
  return loadCachedTasks();
});

/** Fetches one server page and normalizes it. `page === 1` is treated as a full refresh (replaces the loaded set); anything after is "load more" (appended). */
export const fetchTasksPage = createAsyncThunk<
  Awaited<ReturnType<typeof fetchTasksPageApi>>,
  number,
  { state: RootState }
>("tasks/fetchPage", async (page, { getState }) => {
  const { pageSize } = getState().tasks;
  return fetchTasksPageApi(page, pageSize);
});

/** Fetches a single task, used for the detail panel and to backfill tasks a realtime event references that we haven't loaded yet. */
export const fetchTaskById = createAsyncThunk("tasks/fetchById", async (id: string) => {
  return fetchTaskByIdApi(id);
});

interface TaskUpdatedPayload {
  id: string;
  status: unknown;
  updatedAt: unknown;
}

interface TaskAssignedPayload {
  id: string;
  assignee: unknown;
}

interface AnnotationCreatedPayload {
  taskId: string;
  at: unknown;
}

/**
 * Applies a `task.updated` WS event. If the task isn't loaded yet (it may
 * live on a page we haven't fetched), we backfill it via `GET /api/tasks/:id`
 * first, then re-apply the event's own status/updatedAt on top -- the mock's
 * per-task GET returns static, deterministically-generated data that doesn't
 * know about live events, so the event's fields must win once both are in.
 * If the task genuinely doesn't exist (404) the event is dropped; there is
 * nothing sensible to merge it into.
 */
export const applyTaskUpdatedEvent = createAsyncThunk<void, TaskUpdatedPayload, { state: RootState }>(
  "tasks/applyTaskUpdatedEvent",
  async (payload, { dispatch, getState }) => {
    const alreadyLoaded = Boolean(getState().tasks.entities[payload.id]);
    if (!alreadyLoaded) {
      const result = await dispatch(fetchTaskById(payload.id));
      if (fetchTaskById.rejected.match(result)) return;
    }
    dispatch(tasksSlice.actions.taskUpdatedRealtime(payload));
  },
);

export const applyTaskAssignedEvent = createAsyncThunk<void, TaskAssignedPayload, { state: RootState }>(
  "tasks/applyTaskAssignedEvent",
  async (payload, { dispatch, getState }) => {
    const alreadyLoaded = Boolean(getState().tasks.entities[payload.id]);
    if (!alreadyLoaded) {
      const result = await dispatch(fetchTaskById(payload.id));
      if (fetchTaskById.rejected.match(result)) return;
    }
    dispatch(tasksSlice.actions.taskAssignedRealtime(payload));
  },
);

export const applyAnnotationCreatedEvent = createAsyncThunk<void, AnnotationCreatedPayload, { state: RootState }>(
  "tasks/applyAnnotationCreatedEvent",
  async (payload, { dispatch, getState }) => {
    const alreadyLoaded = Boolean(getState().tasks.entities[payload.taskId]);
    if (!alreadyLoaded) {
      const result = await dispatch(fetchTaskById(payload.taskId));
      if (fetchTaskById.rejected.match(result)) return;
    }
    dispatch(tasksSlice.actions.annotationCreatedRealtime(payload));
  },
);

const tasksSlice = createSlice({
  name: "tasks",
  initialState,
  reducers: {
    setSelectedTaskId(state, action: PayloadAction<string | null>) {
      state.selectedTaskId = action.payload;
    },
    setSearchFilter(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
    },
    setTypeFilter(state, action: PayloadAction<TaskTypeFilter>) {
      state.filters.type = action.payload;
    },
    setStatusFilter(state, action: PayloadAction<TaskStatusFilter>) {
      state.filters.status = action.payload;
    },
    setSort(state, action: PayloadAction<{ sortBy: TasksSortBy; sortDir: SortDirection }>) {
      state.filters.sortBy = action.payload.sortBy;
      state.filters.sortDir = action.payload.sortDir;
    },
    setWsStatus(state, action: PayloadAction<WsConnectionStatus>) {
      state.wsStatus = action.payload;
    },
    taskUpdatedRealtime(state, action: PayloadAction<TaskUpdatedPayload>) {
      if (!state.entities[action.payload.id]) return;
      const { status, rawStatus } = normalizeStatus(action.payload.status);
      const updatedAt = normalizeTimestamp(action.payload.updatedAt);
      tasksAdapter.updateOne(state, {
        id: action.payload.id,
        changes: { status, rawStatus, updatedAt },
      });
    },
    taskAssignedRealtime(state, action: PayloadAction<TaskAssignedPayload>) {
      if (!state.entities[action.payload.id]) return;
      const assignee = normalizeAssignee(action.payload.assignee);
      tasksAdapter.updateOne(state, { id: action.payload.id, changes: { assignee } });
    },
    annotationCreatedRealtime(state, action: PayloadAction<AnnotationCreatedPayload>) {
      const existing = state.entities[action.payload.taskId];
      if (!existing) return;
      const updatedAt = normalizeTimestamp(action.payload.at);
      tasksAdapter.updateOne(state, {
        id: action.payload.taskId,
        changes: { annotationCount: existing.annotationCount + 1, updatedAt },
      });
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(hydrateTasksFromCache.fulfilled, (state, action) => {
        if (!action.payload || state.ids.length > 0) return;
        tasksAdapter.setAll(state, action.payload.tasks);
        state.dataSource = "cache";
        state.cachedAt = action.payload.cachedAt;
        state.total = action.payload.tasks.length;
      })
      .addCase(fetchTasksPage.pending, (state) => {
        state.error = null;
        if (state.ids.length === 0) {
          state.status = "loading";
        } else {
          state.isRevalidating = true;
        }
      })
      .addCase(fetchTasksPage.fulfilled, (state, action) => {
        const { items, page, pageSize, total } = action.payload;
        if (page === 1) {
          tasksAdapter.setAll(state, items);
        } else {
          tasksAdapter.upsertMany(state, items);
        }
        state.page = page;
        state.pageSize = pageSize;
        state.total = total;
        state.status = "succeeded";
        state.isRevalidating = false;
        state.dataSource = "network";
        state.cachedAt = Date.now();
        state.error = null;
        saveCachedTasksInBackground(tasksAdapter.getSelectors().selectAll(state));
      })
      .addCase(fetchTasksPage.rejected, (state, action) => {
        state.isRevalidating = false;
        state.status = state.ids.length === 0 ? "failed" : state.status;
        state.error = action.error.message ?? "Failed to load tasks";
      })
      .addCase(fetchTaskById.fulfilled, (state, action) => {
        tasksAdapter.upsertOne(state, action.payload);
      });
  },
});

export const {
  setSelectedTaskId,
  setSearchFilter,
  setTypeFilter,
  setStatusFilter,
  setSort,
  setWsStatus,
} = tasksSlice.actions;

export { tasksAdapter };
export default tasksSlice.reducer;
