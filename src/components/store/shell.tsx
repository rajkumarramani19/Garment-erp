"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { signOut } from "@/app/login/actions";
import { STORE_NAME } from "@/lib/store/config";
import { Icon, type IconName } from "./icons";

const NAV: { label: string; icon: IconName; href?: string }[] = [
  { label: "Home", icon: "home", href: "/store" },
  { label: "Orders", icon: "cart", href: "/store/orders" },
  { label: "Shipping", icon: "truck" },
  { label: "Products", icon: "box" },
  { label: "Marketing", icon: "megaphone" },
  { label: "Customers", icon: "users" },
  { label: "Team", icon: "lock" },
];

export function StoreShell({
  initialTheme,
  sample,
  children,
}: {
  initialTheme: "light" | "dark";
  sample: boolean;
  children: React.ReactNode;
}) {
  const [theme, setTheme] = useState(initialTheme);
  const pathname = usePathname();

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.cookie = `store-theme=${next}; path=/store; max-age=31536000; samesite=lax`;
  }

  return (
    <div className="store min-h-screen lg:flex" data-theme={theme}>
      <aside className="p-3 lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 lg:p-4">
        <div className="panel flex flex-col p-3 lg:h-full">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-base font-semibold">{STORE_NAME}</span>
            <button
              type="button"
              onClick={toggleTheme}
              className="control !px-2.5"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} />
            </button>
          </div>

          <nav aria-label="Store" className="mt-3 flex gap-1 overflow-x-auto lg:flex-col">
            {NAV.map((item) => {
              const base = "flex min-h-[40px] shrink-0 items-center gap-2.5 rounded-[10px] px-3 text-sm";
              if (!item.href) {
                return (
                  <span key={item.label} className={clsx(base, "muted")}>
                    <Icon name={item.icon} />
                    {item.label}
                    <span className="ml-auto text-xs">Soon</span>
                  </span>
                );
              }
              const active = pathname === item.href;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={clsx(base, active ? "well font-semibold" : "font-medium")}
                >
                  <Icon name={item.icon} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 flex gap-2 lg:mt-auto lg:flex-col">
            <Link href="/dashboard" className="control flex-1 lg:flex-none">
              <Icon name="factory" /> Factory ERP
            </Link>
            <form action={signOut} className="flex-1 lg:flex-none">
              <button type="submit" className="control w-full">Sign out</button>
            </form>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-3 pb-8 lg:py-4 lg:pl-0 lg:pr-5">
        {sample && (
          <p className="well mb-4 px-4 py-2.5 text-sm">
            <strong>Sample data.</strong> These orders are invented. Your Shopify store is not connected yet.
          </p>
        )}
        {children}
      </main>
    </div>
  );
}
