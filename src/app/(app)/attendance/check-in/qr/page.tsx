"use client";

import { clientPage } from "@/components/client-page";
import QRCode from "qrcode";
import { PrintButton } from "@/components/print-button";
import { createClient } from "@/lib/supabase/client";

export default clientPage(async (params) => {
  const supabase = createClient();
  const { data: location } = await supabase.from("work_locations").select("*").eq("id", params.id ?? "").maybeSingle();
  if (!location) return <p>This location was removed. Go back and choose another.</p>;

  const svg = await QRCode.toString(`${window.location.origin}/checkin?qr=${location.qr_token}`, {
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
});
