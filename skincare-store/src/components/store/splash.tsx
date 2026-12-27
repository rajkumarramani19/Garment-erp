// The seven petals of the logo's "A", drawn pointing up and then turned: [turn, shape]
const PETALS: [number, string][] = [
  [-90, "M-1.6-12.5 1.6-12.5 2-28-2.4-30.5Z"],
  [-60, "M-1.8-12.8 1.8-12.8 1.9-25-1.9-23.6Z"],
  [-30, "M-1.7-13 1.7-13 1.9-29.5-1.9-27.7Z"],
  [0, "M-1.6-13 1.6-13 2.7-43 0-47-2.7-43Z"],
  [30, "M-1.7-13 1.7-13 1.9-27.7-1.9-29.5Z"],
  [60, "M-1.8-12.8 1.8-12.8 1.9-23.6-1.9-25Z"],
  [90, "M-1.6-12.5 1.6-12.5 2.4-30.5-2-28Z"],
];

function Petals({ className }: { className: string }) {
  return (
    <svg viewBox="-32 -49 64 53" className={`petals ${className}`} aria-hidden="true">
      {PETALS.map(([turn, d]) => (
        // opens from the middle petal outwards
        <g key={turn} transform={`rotate(${turn})`}><path d={d} style={{ "--n": Math.abs(turn) / 30 } as React.CSSProperties} /></g>
      ))}
    </svg>
  );
}

/** Covers the screen for three seconds when the app is opened, then fades by itself. Timing is in store.css (.splash). */
export function Splash({ theme, palette }: { theme: string; palette: string }) {
  return (
    <div className="store splash no-print" data-theme={theme} data-palette={palette} aria-hidden="true">
      <Petals className="w-36" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="" width={600} height={51} className="logo splash-name h-auto w-60" />
    </div>
  );
}

/** Runs before the page is drawn, so reloading in the same tab doesn't play the opening again. */
export const SPLASH_ONCE = `try{if(sessionStorage.getItem("store-opened"))document.documentElement.dataset.opened="1";sessionStorage.setItem("store-opened","1")}catch(e){}`;

/** Shown inside the page while the next page is being fetched. */
export function PageLoading() {
  return (
    <div role="status" className="page-loading grid min-h-[55vh] place-content-center justify-items-center gap-3">
      <Petals className="w-16" />
      <span className="muted text-sm">Loading</span>
    </div>
  );
}
