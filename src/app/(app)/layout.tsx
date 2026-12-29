import { Sidebar } from "@/components/sidebar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex print:block">
      <Sidebar />
      <main className="min-h-screen flex-1 overflow-x-auto p-6 print:overflow-visible print:p-0">{children}</main>
    </div>
  );
}
