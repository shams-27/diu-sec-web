export interface WingChartEntry {
  name: string;
  members: number;
}

/** CSS-only bar chart; widths are relative to the largest wing. */
export function WingDistributionChart({ entries }: { entries: readonly WingChartEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-4 font-mono text-sm text-muted-foreground" role="status">
        No wing data available
      </p>
    );
  }

  const max = Math.max(...entries.map((entry) => entry.members), 1);

  return (
    <ul className="space-y-4" aria-label="Approved members by wing">
      {entries.map((entry) => (
        <li key={entry.name}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-mono text-xs font-semibold uppercase tracking-wide">{entry.name}</span>
            <span className="font-mono text-sm tabular-nums text-muted-foreground">{entry.members} members</span>
          </div>
          <div
            className="mt-2 h-3 w-full border-2 border-foreground bg-muted"
            role="img"
            aria-label={`${entry.name}: ${entry.members} members`}
          >
            <div
              aria-hidden="true"
              className="h-full bg-primary transition-[width] duration-300 ease-out motion-reduce:transition-none"
              style={{ width: `${(entry.members / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
