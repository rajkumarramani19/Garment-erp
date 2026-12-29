import Link from "next/link";
import clsx from "clsx";

/** Phone-first frame for the staff pages: indigo header, white sheet, and tabs once signed in. */
export function StaffShell({
  title,
  subtitle,
  tab,
  qr = "",
  children,
}: {
  title: string;
  subtitle: string;
  tab?: "today" | "salary";
  qr?: string;
  children: React.ReactNode;
}) {
  const query = qr ? `?qr=${encodeURIComponent(qr)}` : "";
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="px-6 pb-7 pt-9">
        <p className="text-brand-100">{subtitle}</p>
        <h1 className="mt-1 text-3xl font-bold !text-white">{title}</h1>
      </header>
      <main className={clsx("flex-1 space-y-5 rounded-t-[28px] bg-white px-5 pt-6", tab ? "pb-28" : "pb-8")}>
        {children}
      </main>
      {tab && (
        <nav className="fixed inset-x-0 bottom-0 mx-auto grid max-w-md grid-cols-2 gap-2 border-t border-slate-200 bg-white p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {[
            { id: "today", label: "Today", href: `/checkin${query}` },
            { id: "salary", label: "My salary", href: `/checkin/salary${query}` },
          ].map((t) => (
            <Link
              key={t.id}
              href={t.href}
              aria-current={t.id === tab ? "page" : undefined}
              className={clsx(
                "rounded-xl py-3 text-center font-semibold",
                t.id === tab ? "bg-brand-50 text-brand-800" : "text-slate-600"
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
