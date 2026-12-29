import type { Metadata } from "next";

export const metadata: Metadata = { title: "Staff attendance" };

export default function CheckinLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-brand-800">{children}</div>;
}
