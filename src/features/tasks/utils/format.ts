const UNITS: Array<{ limit: number; divisor: number; label: string }> = [
  { limit: 60_000, divisor: 1000, label: "s" },
  { limit: 3_600_000, divisor: 60_000, label: "m" },
  { limit: 86_400_000, divisor: 3_600_000, label: "h" },
  { limit: Infinity, divisor: 86_400_000, label: "d" },
];

/** Formats an epoch-ms timestamp as a short "Xs/Xm/Xh/Xd ago" string relative to `now`. */
export function formatRelativeTime(epochMs: number, now: number = Date.now()): string {
  if (epochMs <= 0) return "unknown";
  const diff = now - epochMs;
  if (diff < 0) return "just now";
  for (const unit of UNITS) {
    if (diff < unit.limit) {
      const value = Math.max(0, Math.floor(diff / unit.divisor));
      return `${value}${unit.label} ago`;
    }
  }
  return "unknown";
}
