"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { Spinner } from "@/components/ui/Spinner";
import { RelativeTime } from "@/components/common/RelativeTime";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  selectAllTasks,
  selectFilteredSortedTasks,
  selectSelectedTaskId,
  selectTasksError,
  selectTasksMeta,
  selectTasksStatus,
} from "../selectors/tasksSelectors";
import { fetchTasksPage, setSelectedTaskId } from "../slice/tasksSlice";
import { StatusBadge } from "./StatusBadge";
import { TYPE_LABEL } from "../utils/labels";

export function TaskTable() {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectTasksStatus);
  const error = useAppSelector(selectTasksError);
  const allTasks = useAppSelector(selectAllTasks);
  const tasks = useAppSelector(selectFilteredSortedTasks);
  const meta = useAppSelector(selectTasksMeta);
  const selectedTaskId = useAppSelector(selectSelectedTaskId);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  async function handleLoadMore() {
    setIsLoadingMore(true);
    try {
      await dispatch(fetchTasksPage(meta.page + 1)).unwrap();
    } catch {
      // fetchTasksPage.rejected already recorded the error in state; nothing more to do here
    } finally {
      setIsLoadingMore(false);
    }
  }

  if (status === "loading" && allTasks.length === 0) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-gray-200 bg-white p-12">
        <Spinner label="Loading tasks…" />
      </div>
    );
  }

  if (status === "failed" && allTasks.length === 0) {
    return (
      <ErrorBanner
        message={error ?? "Failed to load tasks."}
        onRetry={() => dispatch(fetchTasksPage(1))}
      />
    );
  }

  if (allTasks.length === 0) {
    return <EmptyState title="No tasks yet" description="Tasks will appear here once loaded." />;
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <ErrorBanner message={error} onRetry={() => dispatch(fetchTasksPage(meta.page))} /> : null}

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        {tasks.length === 0 ? (
          <EmptyState title="No tasks match your filters" description="Try clearing the search or filters." />
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-2 font-medium">Title</th>
                <th className="px-4 py-2 font-medium">Type</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Assignee</th>
                <th className="px-4 py-2 font-medium">Annotations</th>
                <th className="px-4 py-2 font-medium">Updated</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr
                  key={task.id}
                  onClick={() => dispatch(setSelectedTaskId(task.id))}
                  aria-selected={task.id === selectedTaskId}
                  className={`cursor-pointer border-b border-gray-100 last:border-0 hover:bg-gray-50 ${
                    task.id === selectedTaskId ? "bg-blue-50" : ""
                  }`}
                >
                  <td className="px-4 py-2">
                    <div className="font-medium text-gray-900">{task.title}</div>
                    <div className="text-xs text-gray-400">{task.id}</div>
                  </td>
                  <td className="px-4 py-2">
                    <Badge tone={task.type === "unknown" ? "neutral" : "info"}>
                      {task.type === "unknown" ? `Unknown (${task.rawType})` : TYPE_LABEL[task.type]}
                    </Badge>
                  </td>
                  <td className="px-4 py-2">
                    <StatusBadge status={task.status} rawStatus={task.rawStatus} />
                  </td>
                  <td className="px-4 py-2 text-gray-700">{task.assignee ? task.assignee.name : "Unassigned"}</td>
                  <td className="px-4 py-2 text-gray-700">{task.annotationCount}</td>
                  <td className="px-4 py-2 text-gray-500">
                    <RelativeTime epochMs={task.updatedAt} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex items-center justify-between text-sm text-gray-500">
        <span>
          {meta.loadedCount} of {meta.total} tasks loaded
          {tasks.length !== allTasks.length ? ` (${tasks.length} shown after filters)` : ""}
        </span>
        {meta.hasMore ? (
          <Button variant="secondary" onClick={handleLoadMore} disabled={isLoadingMore}>
            {isLoadingMore ? <Spinner label="Loading more…" /> : "Load more"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
