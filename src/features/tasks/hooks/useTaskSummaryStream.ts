import { useEffect } from "react";
import { useAppDispatch } from "@/store/hooks";
import { buildSummaryStreamUrl } from "../services/tasksApi";
import { summaryChunkReceived, summaryStreamDone, summaryStreamErrored, summaryStreamStarted } from "../slice/summarySlice";

/**
 * Streams the markdown summary for `taskId` over SSE (via the browser's
 * native `EventSource`, since the mock's endpoint speaks plain SSE) and
 * writes it into the summary slice chunk by chunk so the UI can render it
 * incrementally.
 *
 * Effect cleanup closes the `EventSource` whenever `taskId` changes or the
 * component unmounts, which is what cancels an in-flight stream when the
 * user switches tasks mid-stream. `retryToken` is a caller-supplied value
 * (e.g. a counter bumped by a "Retry" button) that, when changed, re-runs
 * the effect and opens a fresh connection for the same task.
 */
export function useTaskSummaryStream(taskId: string | null, retryToken: number = 0): void {
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!taskId) return;

    dispatch(summaryStreamStarted({ taskId }));
    const source = new EventSource(buildSummaryStreamUrl(taskId));

    source.onmessage = (event) => {
      let chunk: unknown;
      try {
        chunk = JSON.parse(event.data);
      } catch {
        return; // malformed SSE frame; skip it, keep the stream alive
      }
      if (typeof chunk !== "string") return;
      dispatch(summaryChunkReceived({ taskId, chunk }));
    };

    source.addEventListener("done", () => {
      dispatch(summaryStreamDone({ taskId }));
      source.close();
    });

    // Closing inside the handler prevents EventSource's built-in
    // auto-reconnect from kicking in -- we want one clear "error" state the
    // user can react to (e.g. via Retry), not a silent infinite retry loop.
    source.onerror = () => {
      dispatch(summaryStreamErrored({ taskId, error: "Connection to the summary stream was lost." }));
      source.close();
    };

    return () => {
      source.close();
    };
  }, [taskId, retryToken, dispatch]);
}
