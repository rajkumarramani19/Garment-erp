import { OfficeOnly } from "@/components/office-only";
import { Sidebar } from "@/components/sidebar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <OfficeOnly>
      <div className="md:flex print:!block">
        <Sidebar />
        <main className="min-w-0 flex-1 overflow-x-auto p-4 md:min-h-screen md:p-6 print:overflow-visible print:p-0">
          {children}
        </main>
      </div>
    </OfficeOnly>
  );
}
