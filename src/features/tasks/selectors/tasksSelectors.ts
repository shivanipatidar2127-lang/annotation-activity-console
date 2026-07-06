import { createSelector } from "@reduxjs/toolkit";
import type { RootState } from "@/store";
import { tasksAdapter } from "../slice/tasksSlice";

export const tasksEntitySelectors = tasksAdapter.getSelectors<RootState>((state) => state.tasks);

export const selectAllTasks = tasksEntitySelectors.selectAll;

export const selectTasksStatus = (state: RootState) => state.tasks.status;
export const selectTasksError = (state: RootState) => state.tasks.error;
export const selectWsStatus = (state: RootState) => state.tasks.wsStatus;
export const selectFilters = (state: RootState) => state.tasks.filters;
export const selectDataSource = (state: RootState) => state.tasks.dataSource;
export const selectIsRevalidating = (state: RootState) => state.tasks.isRevalidating;
export const selectCachedAt = (state: RootState) => state.tasks.cachedAt;
export const selectSelectedTaskId = (state: RootState) => state.tasks.selectedTaskId;

export const selectTasksMeta = createSelector(
  [(state: RootState) => state.tasks.page, (state: RootState) => state.tasks.pageSize, (state: RootState) => state.tasks.total, selectAllTasks],
  (page, pageSize, total, all) => ({
    page,
    pageSize,
    total,
    loadedCount: all.length,
    hasMore: all.length < total,
  }),
);

export const selectSelectedTask = createSelector(
  [tasksEntitySelectors.selectEntities, selectSelectedTaskId],
  (entities, selectedId) => (selectedId ? (entities[selectedId] ?? null) : null),
);

/**
 * Derived, filtered, sorted view for the table. Memoized: only recomputes
 * when the loaded task set or the active filters actually change, not on
 * every store update (e.g. an unrelated WS status change).
 */
export const selectFilteredSortedTasks = createSelector([selectAllTasks, selectFilters], (tasks, filters) => {
  const term = filters.search.trim().toLowerCase();

  let result = tasks;

  if (term) {
    result = result.filter(
      (task) => task.title.toLowerCase().includes(term) || task.id.toLowerCase().includes(term),
    );
  }
  if (filters.type !== "all") {
    result = result.filter((task) => task.type === filters.type);
  }
  if (filters.status !== "all") {
    result = result.filter((task) => task.status === filters.status);
  }

  const dir = filters.sortDir === "asc" ? 1 : -1;
  return [...result].sort((a, b) => {
    if (filters.sortBy === "title") {
      return a.title.localeCompare(b.title) * dir;
    }
    return (a.updatedAt - b.updatedAt) * dir;
  });
});
