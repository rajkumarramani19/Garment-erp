import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { APP_COMPANIES, APP_NAME } from "@/lib/constants";
import "./globals.css";

const sans = Figtree({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: APP_NAME,
  description: `Staff attendance for ${APP_COMPANIES}`,
};

export const viewport: Viewport = { themeColor: "#262f78" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
