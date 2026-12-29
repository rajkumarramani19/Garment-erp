"use client";

import { useState } from "react";
import clsx from "clsx";
import { punch } from "@/app/checkin/actions";
import type { GpsReading } from "@/lib/checkin";
import type { CheckinMode } from "@/lib/database.types";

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
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  const needsQr = (mode === "qr" || mode === "gps_and_qr") && !qrToken;
  const needsGps = mode === "gps" || mode === "gps_and_qr" || (mode === "gps_or_qr" && !qrToken);

  async function onClick() {
    setBusy(true);
    setResult(null);
    try {
      setResult(await punch(kind, needsGps ? await readGps() : null, qrToken));
    } catch (e) {
      const fromGps = needsGps && e instanceof Error && /location|GPS/.test(e.message);
      setResult({ ok: false, message: fromGps ? e.message : "Something went wrong. Check your internet and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {needsQr ? (
        <p className="card text-center">Scan the QR code at the factory with your phone camera to continue.</p>
      ) : (
        <button
          type="button"
          onClick={onClick}
          disabled={busy}
          className={clsx(
            "w-full rounded-lg py-6 text-xl font-semibold text-white disabled:opacity-60",
            kind === "in" ? "bg-green-700 hover:bg-green-800" : "bg-brand-600 hover:bg-brand-700"
          )}
        >
          {busy ? "Checking..." : kind === "in" ? "Check in" : again ? "Update out time" : "Check out"}
        </button>
      )}
      <p role="status" className={clsx("text-center text-sm", result?.ok ? "text-green-700" : "text-red-700")}>
        {result?.message}
      </p>
    </div>
  );
}
