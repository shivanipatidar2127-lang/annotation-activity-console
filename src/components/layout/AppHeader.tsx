"use client";

import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { useAppSelector } from "@/store/hooks";
import { selectWsStatus } from "@/features/tasks/selectors/tasksSelectors";
import type { WsConnectionStatus } from "@/features/tasks/slice/tasksSlice";

const STATUS_LABEL: Record<WsConnectionStatus, string> = {
  idle: "Connecting…",
  connecting: "Connecting…",
  open: "Live",
  reconnecting: "Reconnecting…",
  closed: "Disconnected",
};

const STATUS_TONE: Record<WsConnectionStatus, BadgeTone> = {
  idle: "neutral",
  connecting: "neutral",
  open: "success",
  reconnecting: "warning",
  closed: "danger",
};

export function AppHeader() {
  const wsStatus = useAppSelector(selectWsStatus);

  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <div>
          <h1 className="text-base font-semibold text-gray-900">Annotation Activity Console</h1>
          <p className="text-xs text-gray-500">Live task status, assignments, and AI summaries</p>
        </div>
        <Badge tone={STATUS_TONE[wsStatus]}>
          <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-current align-middle" />
          {STATUS_LABEL[wsStatus]}
        </Badge>
      </div>
    </header>
  );
}
