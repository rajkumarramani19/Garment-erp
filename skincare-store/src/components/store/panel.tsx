import clsx from "clsx";
import { Entrance } from "./entrance";
import { LivePill } from "./live";

export function Panel({
  title,
  note,
  aside,
  className,
  children,
}: {
  title: string;
  note?: string;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={clsx("panel min-w-0 p-4 sm:p-5", className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {note && <p className="muted text-sm">{note}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function PageHeader({ title, note, children }: { title: string; note: string; children?: React.ReactNode }) {
  return (
    <header className="mb-4">
      <Entrance />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight lg:text-4xl">{title}</h1>
          <p className="muted text-sm">{note}</p>
        </div>
        <LivePill />
      </div>
      {children && <div className="mt-4 flex flex-wrap items-center justify-between gap-3">{children}</div>}
    </header>
  );
}
