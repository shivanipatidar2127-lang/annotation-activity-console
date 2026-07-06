"use client";

import { useEffect, useState } from "react";
import { formatRelativeTime } from "@/features/tasks/utils/format";

/** Renders "Xs/Xm/Xh/Xd ago" for an epoch-ms timestamp and keeps itself fresh every second, without needing the parent to re-render. */
export function RelativeTime({ epochMs }: { epochMs: number }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return <span>{formatRelativeTime(epochMs, now)}</span>;
}
