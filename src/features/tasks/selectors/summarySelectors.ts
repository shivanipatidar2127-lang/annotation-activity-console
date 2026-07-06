import type { RootState } from "@/store";
import type { SummaryEntry } from "../slice/summarySlice";

const EMPTY_SUMMARY: SummaryEntry = { status: "idle", text: "", error: null };

export const selectSummaryForTask = (taskId: string | null) => (state: RootState): SummaryEntry => {
  if (!taskId) return EMPTY_SUMMARY;
  return state.summary.byTaskId[taskId] ?? EMPTY_SUMMARY;
};
