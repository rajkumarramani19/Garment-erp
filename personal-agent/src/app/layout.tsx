import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "My Agent",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "My Agent", statusBarStyle: "black" },
};
export const viewport: Viewport = { themeColor: "#050b14" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
