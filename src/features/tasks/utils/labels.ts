import type { TaskStatus, TaskType } from "../types/task";

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  qa: "QA",
  done: "Done",
  unknown: "Unknown",
};

export const TYPE_LABEL: Record<TaskType, string> = {
  image: "Image",
  audio: "Audio",
  text: "Text",
  unknown: "Unknown",
};
