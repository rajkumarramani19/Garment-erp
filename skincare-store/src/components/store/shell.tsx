"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/login/actions";
import { STORE_NAME } from "@/lib/store/config";
import { Icon, type IconName } from "./icons";

const NAV: { label: string; icon: IconName; href: string }[] = [
  { label: "Home", icon: "home", href: "/" },
  { label: "Orders", icon: "cart", href: "/orders" },
  { label: "Shipping", icon: "truck", href: "/shipping" },
  { label: "Instagram", icon: "camera", href: "/instagram" },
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
    document.cookie = `store-theme=${next}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <div className="store min-h-screen" data-theme={theme}>
      <div className="mx-auto max-w-[1500px]">
        <header className="no-print flex items-center justify-between gap-3 px-4 pb-3 pt-4 lg:px-7 lg:pt-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt={STORE_NAME} width={600} height={51} className="logo h-auto w-40 lg:w-48" />
          <nav aria-label="Store" className="menu">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}>
                <Icon name={item.icon} />
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center justify-end gap-2 lg:w-48">
            <button
              type="button"
              onClick={toggleTheme}
              className="control !px-2.5"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} />
            </button>
            <form action={signOut}>
              <button type="submit" className="control">Sign out</button>
            </form>
          </div>
        </header>

        <main className="print-plain px-3 pb-28 pt-2 sm:px-4 lg:px-7 lg:pb-10">
          {sample && (
            <p className="no-print well mb-5 px-4 py-2.5 text-sm">
              <strong>Sample data.</strong> Product names, prices and photos are from your website. All orders, sales and Instagram figures are invented until your accounts are connected.
            </p>
          )}
          {children}
          <p className="no-print muted mt-8 text-center text-sm">Coming soon: Products, Marketing, Customers and Team</p>
        </main>
      </div>
    </div>
  );
}
