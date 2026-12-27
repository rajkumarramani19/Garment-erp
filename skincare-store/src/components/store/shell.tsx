"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { STORE_NAME } from "@/lib/store/config";
import type { Palette, Theme } from "@/lib/store/appearance";
import { AppearanceProvider, useAppearance } from "./appearance";
import type { LiveData } from "@/lib/store/live";
import { profileStore } from "@/lib/store/settings";
import { Icon, type IconName } from "./icons";
import { LiveProvider, useConversations, useLive } from "./live";
import { Notifications } from "./notifications";
import { initialsOf } from "./settings-panels";

const NAV: { label: string; icon: IconName; href: string }[] = [
  { label: "Home", icon: "home", href: "/" },
  { label: "Orders", icon: "cart", href: "/orders" },
  { label: "Shipping", icon: "truck", href: "/shipping" },
  { label: "Instagram", icon: "camera", href: "/instagram" },
  { label: "Messages", icon: "chat", href: "/messages" },
];

type ShellProps = { sample: boolean; children: React.ReactNode };

export function StoreShell({ initialTheme, initialPalette, live, ...rest }: ShellProps & { live: LiveData; initialTheme: Theme; initialPalette: Palette }) {
  return (
    <AppearanceProvider initialTheme={initialTheme} initialPalette={initialPalette}>
      <LiveProvider live={live}><Frame {...rest} /></LiveProvider>
    </AppearanceProvider>
  );
}

function Frame({ sample, children }: ShellProps) {
  const { theme, setTheme } = useAppearance();
  const pathname = usePathname();
  const { openOrders } = useLive();
  const unread = useConversations().filter((c) => c.unread && !c.done).length;
  const { name } = profileStore.use();
  const badges: Record<string, { count: number; meaning: string }> = {
    "/orders": { count: openOrders, meaning: "open" },
    "/messages": { count: unread, meaning: "unread" },
  };

  return (
    <div className="mx-auto max-w-[1500px]">
      <header className="no-print flex items-center justify-between gap-3 px-4 pb-3 pt-4 lg:pl-[104px] lg:pr-7 lg:pt-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt={STORE_NAME} width={600} height={51} className="logo h-auto w-36 sm:w-40 xl:w-48" />
        <nav aria-label="Store" className="menu">
          {NAV.map((item) => {
            const badge = badges[item.href];
            return (
              <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}>
                <Icon name={item.icon} />
                {item.label}
                {!!badge?.count && <span className="badge" title={`${badge.count} ${badge.meaning}`}>{badge.count}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="dock" role="group" aria-label="Tools">
          <Link href="/settings" className="dock-item" aria-label="Settings" aria-current={pathname === "/settings" ? "page" : undefined}><Icon name="gear" /></Link>
          <Notifications />
          <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} className="dock-item" aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
            <Icon name={theme === "dark" ? "sun" : "moon"} />
          </button>
        </div>
        <div className="hidden lg:block">
          <Link href="/settings" aria-label="Your profile" className="control !h-11 !w-11 !px-0 uppercase">{initialsOf(name || "Store owner")}</Link>
        </div>
      </header>

      <main className="print-plain px-3 pb-28 pt-2 sm:px-4 lg:pb-10 lg:pl-[104px] lg:pr-7">
        {sample && (
          <p className="no-print well mb-5 px-4 py-2.5 text-sm">
            <strong>Sample data.</strong> Product names, prices and photos are from your website. All orders, sales, visitors, messages and Instagram figures are invented until your accounts are connected.
          </p>
        )}
        {children}
        <p className="no-print muted mt-8 text-center text-sm">Coming soon: Products, Marketing and Customers</p>
      </main>
    </div>
  );
}
