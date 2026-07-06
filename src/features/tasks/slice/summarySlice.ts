import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type SummaryStatus = "idle" | "streaming" | "done" | "error";

export interface SummaryEntry {
  status: SummaryStatus;
  text: string;
  error: string | null;
}

interface SummaryState {
  byTaskId: Record<string, SummaryEntry>;
}

const initialState: SummaryState = { byTaskId: {} };

function entryFor(state: SummaryState, taskId: string): SummaryEntry {
  const existing = state.byTaskId[taskId];
  if (existing) return existing;
  const created: SummaryEntry = { status: "idle", text: "", error: null };
  state.byTaskId[taskId] = created;
  return created;
}

const summarySlice = createSlice({
  name: "summary",
  initialState,
  reducers: {
    summaryStreamStarted(state, action: PayloadAction<{ taskId: string }>) {
      state.byTaskId[action.payload.taskId] = { status: "streaming", text: "", error: null };
    },
    summaryChunkReceived(state, action: PayloadAction<{ taskId: string; chunk: string }>) {
      const entry = entryFor(state, action.payload.taskId);
      entry.status = "streaming";
      entry.text += action.payload.chunk;
    },
    summaryStreamDone(state, action: PayloadAction<{ taskId: string }>) {
      const entry = entryFor(state, action.payload.taskId);
      entry.status = "done";
    },
    summaryStreamErrored(state, action: PayloadAction<{ taskId: string; error: string }>) {
      const entry = entryFor(state, action.payload.taskId);
      entry.status = "error";
      entry.error = action.payload.error;
    },
  },
});

export const { summaryStreamStarted, summaryChunkReceived, summaryStreamDone, summaryStreamErrored } =
  summarySlice.actions;

export default summarySlice.reducer;
