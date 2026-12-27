import type { Metadata } from "next";
import { STORE_NAME } from "@/lib/store/config";
import "./globals.css";
import "./store.css";

export const metadata: Metadata = {
  title: STORE_NAME,
  description: "Sales and orders for the store",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
