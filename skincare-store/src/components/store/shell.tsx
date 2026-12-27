"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ASSISTANT_NAME, STORE_NAME } from "@/lib/store/config";
import type { Palette, Theme } from "@/lib/store/appearance";
import { AppearanceProvider, useAppearance } from "./appearance";
import type { LiveData } from "@/lib/store/live";
import { profileStore } from "@/lib/store/settings";
import { Icon, type IconName } from "./icons";
import { JarvisProvider } from "./jarvis-chat";
import { LiveProvider, useConversations, useLive } from "./live";
import { Notifications } from "./notifications";
import { initialsOf } from "./settings-panels";
import { useDismiss } from "./use-dismiss";

type NavItem = { label: string; icon: IconName; href: string };
const NAV: NavItem[] = [
  { label: "Home", icon: "home", href: "/" },
  { label: "Orders", icon: "cart", href: "/orders" },
  { label: "Shipping", icon: "truck", href: "/shipping" },
  { label: "Products", icon: "box", href: "/products" },
];
const MORE: NavItem[] = [
  { label: "Customers", icon: "users", href: "/customers" },
  { label: "Marketing", icon: "megaphone", href: "/marketing" },
  { label: "Instagram", icon: "camera", href: "/instagram" },
  { label: "Messages", icon: "chat", href: "/messages" },
];

type ShellProps = { sample: boolean; children: React.ReactNode };

export function StoreShell({ initialTheme, initialPalette, live, ...rest }: ShellProps & { live: LiveData; initialTheme: Theme; initialPalette: Palette }) {
  return (
    <AppearanceProvider initialTheme={initialTheme} initialPalette={initialPalette}>
      <LiveProvider live={live}><JarvisProvider><Frame {...rest} /></JarvisProvider></LiveProvider>
    </AppearanceProvider>
  );
}

function Frame({ sample, children }: ShellProps) {
  const { theme, setTheme } = useAppearance();
  const pathname = usePathname();
  const { openOrders } = useLive();
  const unread = useConversations().filter((c) => c.unread && !c.done).length;
  const { name } = profileStore.use();
  const more = useDismiss<HTMLDivElement>();

  const item = ({ href, icon, label }: NavItem, badge?: string, meaning?: string) => (
    <Link key={href} href={href} className="menu-item" aria-current={pathname === href ? "page" : undefined} onClick={() => more.setOpen(false)}>
      <Icon name={icon} />
      {label}
      {badge && <span className="badge" title={`${badge} ${meaning}`}>{badge}</span>}
    </Link>
  );
  const count = (n: number) => (n ? String(n) : undefined);

  return (
    <div className="mx-auto max-w-[1500px]">
      <header className="no-print flex items-center justify-between gap-3 px-4 pb-3 pt-4 lg:pl-[104px] lg:pr-7 lg:pt-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt={STORE_NAME} width={600} height={51} className="logo h-auto w-36 sm:w-40 xl:w-48" />
        <nav aria-label="Store" className="menu">
          {NAV.map((n) => item(n, n.href === "/orders" ? count(openOrders) : undefined, "open"))}
          <div ref={more.box} className="relative">
            <button type="button" className="menu-item" aria-expanded={more.open} aria-current={MORE.some((m) => m.href === pathname) ? "true" : undefined} onClick={() => more.setOpen(!more.open)}>
              <Icon name="more" />
              More
              {unread > 0 && <span className="badge" title={`${unread} unread`}>{unread}</span>}
            </button>
            {more.open && <div className="more-list">{MORE.map((m) => item(m, m.href === "/messages" ? count(unread) : undefined, "unread"))}</div>}
          </div>
        </nav>
        <div className="dock" role="group" aria-label="Tools">
          <Link href="/assistant" className="dock-item jarvis-button" aria-label={`Ask ${ASSISTANT_NAME}`} aria-current={pathname === "/assistant" ? "page" : undefined}><Icon name="spark" /></Link>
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

      <main className="print-plain px-3 pb-44 pt-2 sm:px-4 lg:pb-10 lg:pl-[104px] lg:pr-7">
        {sample && (
          <p className="no-print well mb-5 px-4 py-2.5 text-sm">
            <strong>Sample data.</strong> Product names, prices and photos are from your website. All orders, customers, stock, ads, visitors, messages and Instagram figures are invented until your accounts are connected.
          </p>
        )}
        {children}
      </main>
    </div>
  );
}
