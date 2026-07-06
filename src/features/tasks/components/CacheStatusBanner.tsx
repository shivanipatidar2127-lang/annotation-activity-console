"use client";

import { RelativeTime } from "@/components/common/RelativeTime";
import { Spinner } from "@/components/ui/Spinner";
import { useAppSelector } from "@/store/hooks";
import { selectCachedAt, selectDataSource, selectIsRevalidating } from "../selectors/tasksSelectors";

/**
 * Keeps the cache honest per assignment requirement #6: while the list on
 * screen came from IndexedDB (not yet confirmed fresh from the server), or
 * a revalidation is in flight, say so explicitly instead of presenting
 * cached data as if it were live.
 */
export function CacheStatusBanner() {
  const dataSource = useAppSelector(selectDataSource);
  const isRevalidating = useAppSelector(selectIsRevalidating);
  const cachedAt = useAppSelector(selectCachedAt);

  const showStaleNotice = dataSource === "cache" || isRevalidating;
  if (!showStaleNotice) return null;

  return (
    <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
      <Spinner />
      <span>
        {dataSource === "cache" && cachedAt ? (
          <>
            Showing cached data from <RelativeTime epochMs={cachedAt} /> — refreshing from the server…
          </>
        ) : (
          "Refreshing from the server…"
        )}
      </span>
    </div>
  );
}
