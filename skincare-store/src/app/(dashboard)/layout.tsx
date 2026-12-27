import { cookies } from "next/headers";
import { StoreShell } from "@/components/store/shell";
import { parsePalette, parseTheme } from "@/lib/store/appearance";
import { showPhone } from "@/lib/store/phone";
import { USING_SAMPLE_DATA, getLiveData } from "@/lib/store/source";
import { getTeam, isAdmin } from "@/lib/store/team";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const saved = await cookies();
  const { data } = await (await createClient()).auth.getUser();
  const admin = isAdmin(data.user);
  const live = await getLiveData(Date.now(), { phone: showPhone(data.user?.phone ?? ""), admin, team: admin ? await getTeam() : [] });
  return (
    <StoreShell initialTheme={parseTheme(saved.get("store-theme")?.value)} initialPalette={parsePalette(saved.get("store-palette")?.value)} live={live} sample={USING_SAMPLE_DATA}>
      {children}
    </StoreShell>
  );
}
