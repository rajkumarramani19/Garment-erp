"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import type { GpsReading } from "@/lib/checkin";
import type { CheckinMode } from "@/lib/database.types";
import { reloadPage } from "@/lib/page-store";
import { punch } from "@/lib/staff";

function readGps(): Promise<GpsReading> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("This phone or browser does not support GPS."));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy }),
      (e) =>
        reject(
          new Error(
            e.code === e.PERMISSION_DENIED
              ? "Location is blocked. Allow location for this site in your browser settings, then try again."
              : "Could not find your location. Turn on GPS, move near a window and try again."
          )
        ),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 }
    );
  });
}

export function PunchButton({
  kind,
  again,
  mode,
  qrToken,
}: {
  kind: "in" | "out";
  again: boolean;
  mode: CheckinMode;
  qrToken: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  const needsQr = (mode === "qr" || mode === "gps_and_qr") && !qrToken;
  const needsGps = mode === "gps" || mode === "gps_and_qr" || (mode === "gps_or_qr" && !qrToken);

  async function onClick() {
    setBusy(true);
    setResult(null);
    try {
      const outcome = await punch(kind, needsGps ? await readGps() : null, qrToken);
      setResult(outcome);
      // One scan, one punch: forget the code so checking out needs a new scan.
      if (outcome.ok && qrToken) router.replace("/checkin", { scroll: false });
      else if (outcome.ok) await reloadPage();
    } catch (e) {
      const fromGps = needsGps && e instanceof Error && /location|GPS/.test(e.message);
      setResult({ ok: false, message: fromGps ? e.message : "Something went wrong. Check your internet and try again." });
    } finally {
      setBusy(false);
    }
  }

  const usesQr = mode !== "gps";
  const steps = [
    usesQr && { label: "QR code", state: qrToken ? "Scanned" : "Not scanned yet", done: !!qrToken },
    needsGps && { label: "Location", state: result?.ok ? "At the factory" : "Checked when you tap", done: !!result?.ok },
  ].filter((s) => !!s);

  return (
    <div className="space-y-5">
      <ul className="grid auto-cols-fr grid-flow-col gap-2">
        {steps.map((s) => (
          <li
            key={s.label}
            className={clsx("rounded-2xl px-3 py-2.5", s.done ? "bg-emerald-50 text-emerald-900" : "bg-slate-100 text-slate-700")}
          >
            <span className="block text-sm">{s.label}</span>
            <span className="block text-sm font-semibold">{s.state}</span>
          </li>
        ))}
      </ul>

      {needsQr ? (
        <div className="mx-auto flex h-52 w-52 flex-col items-center justify-center gap-3 rounded-[28px] border-2 border-dashed border-brand-500 bg-brand-50 p-4 text-center font-semibold text-brand-800">
          <svg viewBox="0 0 24 24" className="h-14 w-14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M8 8h3v3H8zM13 8h3v3h-3zM8 13h3v3H8zM14 14h2v2h-2z" />
          </svg>
          Scan the QR code at the gate with your phone camera
        </div>
      ) : (
        <button
          type="button"
          onClick={onClick}
          disabled={busy}
          className={clsx(
            "relative mx-auto flex h-52 w-52 items-center justify-center rounded-full px-8 text-2xl font-bold leading-tight text-white transition-transform active:scale-95 disabled:opacity-70 motion-reduce:transition-none",
            "after:pointer-events-none after:absolute after:inset-2.5 after:rounded-full after:border-2 after:border-dashed after:border-white/60",
            "focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-brand-200",
            kind === "in" ? "bg-emerald-700 hover:bg-emerald-800" : "bg-brand-600 hover:bg-brand-700"
          )}
        >
          {busy ? "Checking..." : kind === "in" ? "Check in" : again ? "Update out time" : "Check out"}
        </button>
      )}
      <p
        role="status"
        className={clsx(
          "text-center font-medium",
          result && "rounded-2xl px-4 py-3",
          result && (result.ok ? "bg-emerald-50 text-emerald-900" : "bg-thread-50 text-thread-700")
        )}
      >
        {result?.message}
      </p>
    </div>
  );
}
