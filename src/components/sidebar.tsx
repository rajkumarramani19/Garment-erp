"use client";

import { useState } from "react";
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
  const [open, setOpen] = useState(false); // phones only; the menu is always visible from md up

  return (
    <aside className="border-b border-slate-200 bg-white md:flex md:h-screen md:w-56 md:shrink-0 md:flex-col md:border-b-0 md:border-r print:!hidden">
      <div className="flex items-center justify-between px-4 py-3 md:border-b md:border-slate-200 md:py-4">
        <span className="text-lg font-semibold text-slate-900">Garment ERP</span>
        <button
          type="button"
          className="btn-secondary md:hidden"
          aria-expanded={open}
          aria-controls="main-menu"
          onClick={() => setOpen(!open)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>

      <div id="main-menu" className={clsx(open ? "block" : "hidden", "md:flex md:flex-1 md:flex-col")}>
        <nav className="flex-1 space-y-1 px-2 py-4">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={clsx(
                  "block rounded-md px-3 py-3 text-base md:py-2 md:text-sm font-medium",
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
      </div>
    </aside>
  );
}
