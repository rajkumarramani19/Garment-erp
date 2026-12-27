import { cookies } from "next/headers";
import { StoreShell } from "@/components/store/shell";
import { USING_SAMPLE_DATA } from "@/lib/store/source";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("store-theme")?.value === "dark" ? "dark" : "light";
  return (
    <StoreShell initialTheme={theme} sample={USING_SAMPLE_DATA}>
      {children}
    </StoreShell>
  );
}
