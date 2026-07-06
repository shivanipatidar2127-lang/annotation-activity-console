import { useEffect, useRef } from "react";
import { useAppDispatch } from "@/store/hooks";
import { fetchTasksPage, hydrateTasksFromCache } from "../slice/tasksSlice";

/**
 * Runs once on mount: hydrate from the IndexedDB cache first (near-instant,
 * so the UI has something to show immediately), then kick off the real
 * network fetch to revalidate.
 *
 * Guarded with a ref rather than relying on the effect's dependency array
 * because React 18 StrictMode double-invokes effects in development; without
 * the guard this would fire two network requests on every dev mount.
 */
export function useTasksBootstrap(): void {
  const dispatch = useAppDispatch();
  const didRun = useRef(false);

  useEffect(() => {
    if (didRun.current) return;
    didRun.current = true;

    void (async () => {
      await dispatch(hydrateTasksFromCache());
      dispatch(fetchTasksPage(1));
    })();
  }, [dispatch]);
}
