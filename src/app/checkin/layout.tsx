import type { Metadata } from "next";

export const metadata: Metadata = { title: "Staff attendance" };

export default function CheckinLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm space-y-6">{children}</div>
    </main>
  );
}
