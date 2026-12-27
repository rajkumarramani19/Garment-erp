import { INDIA_STATES, INDIA_VIEWBOX } from "@/lib/store/india-map";

type StateCount = { id: string; name: string; count: number };

export function IndiaMap({ states, total }: { states: StateCount[]; total: number }) {
  const counts = new Map(states.map((s) => [s.id, s.count]));
  const max = states[0]?.count ?? 0;
  const shade = (count: number) => (count === 0 ? 0 : Math.min(4, Math.ceil((count / max) * 4)));
  const share = (count: number) => `${Math.round((count / total) * 100)}%`;

  return (
    <div className="grid items-center gap-5 sm:grid-cols-2">
      <div className="well p-3">
        <svg data-grow="wipe" viewBox={INDIA_VIEWBOX} className="mx-auto max-h-[380px] w-full" role="img" aria-label="Map of orders by state; the largest states are listed alongside">
          {INDIA_STATES.map((s) => {
            const count = counts.get(s.id) ?? 0;
            return (
              <path key={s.id} d={s.path} className="state" fill={`var(--map-${shade(count)})`}>
                <title>{`${s.name}: ${count} orders`}</title>
              </path>
            );
          })}
        </svg>
        <div className="muted mt-2 flex items-center justify-center gap-1.5 text-xs">
          Fewer
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="h-3 w-5 rounded-sm" style={{ background: `var(--map-${i})` }} />
          ))}
          More
        </div>
      </div>
      <ol className="space-y-3">
        {states.slice(0, 7).map((s) => (
          <li key={s.id} className="text-sm">
            <div className="mb-1 flex justify-between gap-2">
              <span>{s.name}</span>
              <span><strong data-count>{s.count.toLocaleString("en-IN")}</strong> <span className="muted">{share(s.count)}</span></span>
            </div>
            <div className="well h-2 overflow-hidden">
              <div data-grow="x" className="h-full rounded-r" style={{ width: `${(s.count / max) * 100}%`, background: "var(--s1)" }} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
