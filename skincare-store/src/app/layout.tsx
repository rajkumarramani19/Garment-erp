import type { Metadata } from "next";
import { cookies } from "next/headers";
import { SPLASH_ONCE, Splash } from "@/components/store/splash";
import { parsePalette, parseTheme } from "@/lib/store/appearance";
import { STORE_NAME } from "@/lib/store/config";
import "./globals.css";
import "./store.css";

export const metadata: Metadata = {
  title: STORE_NAME,
  description: "Sales and orders for the store",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const saved = await cookies();
  return (
    // the script below adds an attribute to <html> before React starts
    <html lang="en" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: SPLASH_ONCE }} />
        <Splash theme={parseTheme(saved.get("store-theme")?.value)} palette={parsePalette(saved.get("store-palette")?.value)} />
        {children}
      </body>
    </html>
  );
}
