"use client";

import { EmptyState } from "@/components/ui/EmptyState";
import { RelativeTime } from "@/components/common/RelativeTime";
import { useAppSelector } from "@/store/hooks";
import { selectSelectedTask } from "../selectors/tasksSelectors";
import { StatusBadge } from "./StatusBadge";
import { TaskSummary } from "./TaskSummary";
import { TYPE_LABEL } from "../utils/labels";

export function TaskDetailPanel() {
  const task = useAppSelector(selectSelectedTask);

  if (!task) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <EmptyState title="No task selected" description="Select a task from the list to see its details." />
      </div>
    );
  }

  const metaEntries = Object.entries(task.meta);

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-4">
      <div>
        <h2 className="text-base font-semibold text-gray-900">{task.title}</h2>
        <p className="text-xs text-gray-400">{task.id}</p>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <dt className="text-gray-500">Type</dt>
        <dd className="text-gray-900">{task.type === "unknown" ? `Unknown (${task.rawType})` : TYPE_LABEL[task.type]}</dd>

        <dt className="text-gray-500">Status</dt>
        <dd>
          <StatusBadge status={task.status} rawStatus={task.rawStatus} />
        </dd>

        <dt className="text-gray-500">Assignee</dt>
        <dd className="text-gray-900">{task.assignee ? task.assignee.name : "Unassigned"}</dd>

        <dt className="text-gray-500">Annotations</dt>
        <dd className="text-gray-900">{task.annotationCount}</dd>

        <dt className="text-gray-500">Updated</dt>
        <dd className="text-gray-900">
          <RelativeTime epochMs={task.updatedAt} />
        </dd>
      </dl>

      {metaEntries.length > 0 ? (
        <div className="border-t border-gray-100 pt-3">
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-400">Metadata</p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            {metaEntries.map(([key, value]) => (
              <div key={key} className="contents">
                <dt className="text-gray-500">{key}</dt>
                <dd className="text-gray-900">{String(value)}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      <div className="border-t border-gray-100 pt-3">
        <TaskSummary taskId={task.id} />
      </div>
    </div>
  );
}
