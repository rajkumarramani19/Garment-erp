"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { api } from "@/lib/api";
import { APP_COMPANIES, APP_NAME } from "@/lib/constants";
import { errorText } from "@/lib/page-store";

// The factory pages (orders, production, contractors...) still exist but are not part of this app's menu.
const NAV_ITEMS = [
  { href: "/attendance", label: "Attendance" },
  { href: "/employees", label: "Employees" },
  { href: "/reports/attendance", label: "Monthly attendance" },
  { href: "/reports/late", label: "Late hours" },
  { href: "/reports/salary", label: "Salary" },
  { href: "/reports/bonus", label: "Diwali bonus" },
  { href: "/attendance/check-in", label: "GPS & QR check-in" },
  { href: "/attendance/settings", label: "Shift & holidays" },
];

/** The most specific match only, so /attendance/settings doesn't also light up Attendance. */
function activeHref(pathname: string) {
  return NAV_ITEMS.map((i) => i.href)
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false); // phones only; the menu is always visible from md up

  async function signOut() {
    try {
      await api("officeSignOut");
      router.replace("/login");
    } catch (e) {
      window.alert(errorText(e));
    }
  }

  const current = activeHref(pathname);

  return (
    <aside className="sticky top-0 z-20 bg-brand-800 text-white md:flex md:h-screen md:w-60 md:shrink-0 md:flex-col print:!hidden">
      <div className="flex items-center justify-between px-4 py-3 md:px-5 md:py-5">
        <div>
          <p className="text-lg font-bold leading-tight">{APP_NAME}</p>
          <p className="text-sm text-brand-100">{APP_COMPANIES}</p>
        </div>
        <button
          type="button"
          className="btn bg-white/15 text-white hover:bg-white/25 md:hidden"
          aria-expanded={open}
          aria-controls="main-menu"
          onClick={() => setOpen(!open)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>
      <hr className="stitch mx-4 border-white/25" />

      <div
        id="main-menu"
        className={clsx(
          open ? "block" : "hidden",
          "max-h-[calc(100dvh-4.5rem)] overflow-y-auto md:flex md:max-h-none md:flex-1 md:flex-col"
        )}
      >
        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={item.href === current ? "page" : undefined}
              className={clsx(
                "block rounded-xl px-3 py-3 text-base font-medium md:py-2.5 md:text-sm",
                item.href === current ? "bg-white text-brand-800" : "text-white hover:bg-white/10"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="p-3">
          <button type="button" onClick={() => void signOut()} className="btn w-full bg-white/15 text-white hover:bg-white/25">
            Sign out
          </button>
        </div>
      </div>
    </aside>
  );
}
