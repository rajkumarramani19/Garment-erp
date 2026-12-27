import { PageHeader } from "@/components/store/panel";
import { SettingsTabs } from "@/components/store/settings-panels";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { tab } = await searchParams;
  return (
    <>
      <PageHeader title="Settings" note="Your profile, store, notifications and team" />
      <SettingsTabs key={String(tab)} initial={typeof tab === "string" ? tab : ""} />
    </>
  );
}
