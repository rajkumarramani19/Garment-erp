import { headers } from "next/headers";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { PrintButton } from "@/components/print-button";
import { createClient } from "@/lib/supabase/server";

export default async function LocationQrPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  if (!id) notFound();
  const supabase = await createClient();
  const { data: location } = await supabase.from("work_locations").select("*").eq("id", id).maybeSingle();
  if (!location) notFound();

  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto")?.split(",")[0] ?? "http";
  const svg = await QRCode.toString(`${protocol}://${host}/checkin?qr=${location.qr_token}`, {
    type: "svg",
    margin: 2,
  });

  return (
    <div className="mx-auto max-w-lg space-y-6 text-center">
      <div className="print:hidden">
        <PrintButton />
      </div>
      <h1 className="text-3xl font-semibold">{location.name}</h1>
      <div dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="text-xl">Scan with your phone camera to check in or check out</p>
    </div>
  );
}
