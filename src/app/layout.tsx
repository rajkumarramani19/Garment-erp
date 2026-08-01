import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Garment ERP",
  description: "Garment factory order, production and TNA tracking",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
