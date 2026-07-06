// buggy/TaskTicker.tsx
"use client";

import React, { useEffect, useState } from "react";

type Task = { id: string; title: string; updatedAt: number };

export function TaskTicker({ apiBase }: { apiBase: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Replaces the original `tick` counter. The counter was only ever used to
  // force a re-render once a second; it never needed to know its own
  // previous value. Holding "now" directly means the render below has a
  // pure value to compute elapsed time from -- see bug (A) and bug (E) in
  // DECISIONS.md.
  const [now, setNow] = useState(() => Date.now());

  // (A) keep a running clock for "x seconds ago"
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // (B) refetch whenever selection changes
  useEffect(() => {
    // Guard: `selectedId` starts out `null`, so without this check the
    // effect fired a request to `/api/tasks/null` on first mount. See
    // DECISIONS.md bug (B1).
    if (!selectedId) return;

    // Guard against out-of-order responses: if the user selects a second
    // task before the first request resolves, the stale response must not
    // clobber state after the newer one lands. See DECISIONS.md bug (B4).
    let cancelled = false;

    fetch(`${apiBase}/api/tasks/${selectedId}`)
      .then((r) => {
        // The original code never checked `r.ok`, so a 404/500 error body
        // was parsed and pushed into the list as if it were a real task.
        // See DECISIONS.md bug (B2).
        if (!r.ok) throw new Error(`Failed to load task ${selectedId}: ${r.status}`);
        return r.json() as Promise<Task>;
      })
      .then((t) => {
        if (cancelled) return;
        setTasks((prev) => {
          // Replace any existing entry for this id instead of always
          // appending, and return a new array instead of mutating `prev`
          // in place. See DECISIONS.md bugs (B3) and (B5).
          const withoutExisting = prev.filter((existing) => existing.id !== t.id);
          return [...withoutExisting, t];
        });
      })
      .catch(() => {
        // A failed fetch should not corrupt the list with partial data.
      });

    return () => {
      cancelled = true;
    };
  }, [apiBase, selectedId]);

  // (C) newest first -- sort a copy. `Array.prototype.sort` mutates in
  // place, and calling it directly on `tasks` during render mutated state
  // outside of `setTasks`, which React does not expect. See DECISIONS.md
  // bug (C).
  const sorted = [...tasks].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <ul>
      {sorted.map((t) => (
        // Stable key: `t.id`, not the array index, since the list is
        // reordered on every update and index-based keys cause React to
        // misattribute state/handlers to the wrong row. See DECISIONS.md
        // bug (D).
        <li key={t.id} onClick={() => setSelectedId(t.id)}>
          {t.title} (updated {Math.max(0, Math.floor((now - t.updatedAt) / 1000))}s ago)
        </li>
      ))}
    </ul>
  );
}
