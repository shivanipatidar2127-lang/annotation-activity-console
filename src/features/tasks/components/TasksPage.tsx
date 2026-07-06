"use client";

import { useTaskFeed } from "../hooks/useTaskFeed";
import { useTasksBootstrap } from "../hooks/useTasksBootstrap";
import { CacheStatusBanner } from "./CacheStatusBanner";
import { TaskDetailPanel } from "./TaskDetailPanel";
import { TaskFilters } from "./TaskFilters";
import { TaskTable } from "./TaskTable";

export function TasksPage() {
  useTasksBootstrap();
  useTaskFeed();

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4">
      <CacheStatusBanner />
      <TaskFilters />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <TaskTable />
        <TaskDetailPanel />
      </div>
    </div>
  );
}
