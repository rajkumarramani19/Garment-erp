import type { Metadata } from "next";
import { cookies } from "next/headers";
import { StoreShell } from "@/components/store/shell";
import { STORE_NAME } from "@/lib/store/config";
import { USING_SAMPLE_DATA } from "@/lib/store/source";
import "./store.css";

export const metadata: Metadata = { title: `${STORE_NAME} | Garment ERP` };

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("store-theme")?.value === "dark" ? "dark" : "light";
  return (
    <StoreShell initialTheme={theme} sample={USING_SAMPLE_DATA}>
      {children}
    </StoreShell>
  );
}
