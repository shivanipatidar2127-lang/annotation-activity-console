import { useEffect } from "react";
import { WS_URL } from "@/constants/config";
import { useAppDispatch } from "@/store/hooks";
import { isRawWsEvent } from "../types/events";
import {
  applyAnnotationCreatedEvent,
  applyTaskAssignedEvent,
  applyTaskUpdatedEvent,
  setWsStatus,
} from "../slice/tasksSlice";

const MAX_BACKOFF_MS = 15_000;
const BASE_BACKOFF_MS = 1_000;

/**
 * Subscribes to the mock server's WebSocket event stream and dispatches
 * `task.updated` / `task.assigned` / `annotation.created` events into
 * Redux state for the lifetime of the component that calls this hook.
 *
 * Reconnects with exponential backoff (capped at 15s) whenever the socket
 * closes unexpectedly, and reports connection state to the store so the UI
 * can show a "reconnecting..." indicator instead of silently going stale.
 */
export function useTaskFeed(): void {
  const dispatch = useAppDispatch();

  useEffect(() => {
    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let cleanedUp = false;

    function scheduleReconnect() {
      if (cleanedUp) return;
      const delay = Math.min(BASE_BACKOFF_MS * 2 ** attempt, MAX_BACKOFF_MS);
      attempt += 1;
      dispatch(setWsStatus("reconnecting"));
      reconnectTimer = setTimeout(connect, delay);
    }

    function handleMessage(event: MessageEvent<string>) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(event.data);
      } catch {
        return; // malformed frame; ignore rather than crash the socket handler
      }
      if (!isRawWsEvent(parsed)) return;

      if (parsed.kind === "task.updated") {
        const { id, status, updatedAt } = parsed.payload;
        if (typeof id !== "string") return;
        dispatch(applyTaskUpdatedEvent({ id, status, updatedAt }));
        return;
      }
      if (parsed.kind === "task.assigned") {
        const { id, assignee } = parsed.payload;
        if (typeof id !== "string") return;
        dispatch(applyTaskAssignedEvent({ id, assignee }));
        return;
      }
      if (parsed.kind === "annotation.created") {
        const { taskId, at } = parsed.payload;
        if (typeof taskId !== "string") return;
        dispatch(applyAnnotationCreatedEvent({ taskId, at }));
      }
    }

    function connect() {
      dispatch(setWsStatus(attempt === 0 ? "connecting" : "reconnecting"));
      socket = new WebSocket(WS_URL);

      socket.onopen = () => {
        attempt = 0;
        dispatch(setWsStatus("open"));
      };
      socket.onmessage = handleMessage;
      socket.onerror = () => {
        socket?.close();
      };
      socket.onclose = () => {
        if (cleanedUp) return;
        scheduleReconnect();
      };
    }

    connect();

    return () => {
      cleanedUp = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      socket?.close();
      dispatch(setWsStatus("closed"));
    };
  }, [dispatch]);
}
