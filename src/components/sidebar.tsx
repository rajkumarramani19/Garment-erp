"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { signOut } from "@/app/login/actions";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/orders", label: "Orders" },
  { href: "/production", label: "Production" },
  { href: "/approvals", label: "Approvals" },
  { href: "/contractors", label: "Contractors" },
  { href: "/contractors/payments", label: "Weekly Payments" },
  { href: "/attendance", label: "Attendance" },
  { href: "/employees", label: "Employees" },
  { href: "/reports/attendance", label: "Monthly Attendance" },
  { href: "/reports/late", label: "Late Hours" },
  { href: "/reports/salary", label: "Salary" },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-screen w-56 shrink-0 flex-col border-r border-slate-200 bg-white print:hidden">
      <div className="border-b border-slate-200 px-4 py-4">
        <span className="text-lg font-semibold text-slate-900">Garment ERP</span>
      </div>

      <nav className="flex-1 space-y-1 px-2 py-4">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                "block rounded-md px-3 py-2 text-sm font-medium",
                active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100"
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <form action={signOut} className="border-t border-slate-200 p-2">
        <button type="submit" className="btn-secondary w-full">
          Sign out
        </button>
      </form>
    </aside>
  );
}
