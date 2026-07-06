import { Badge, type BadgeTone } from "@/components/ui/Badge";
import type { TaskStatus } from "../types/task";
import { STATUS_LABEL } from "../utils/labels";

const STATUS_TONE: Record<TaskStatus, BadgeTone> = {
  todo: "neutral",
  in_progress: "info",
  blocked: "danger",
  qa: "warning",
  done: "success",
  unknown: "neutral",
};

export function StatusBadge({ status, rawStatus }: { status: TaskStatus; rawStatus?: string }) {
  const label = status === "unknown" && rawStatus ? `Unknown (${rawStatus})` : STATUS_LABEL[status];
  return <Badge tone={STATUS_TONE[status]}>{label}</Badge>;
}
