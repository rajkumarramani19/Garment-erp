import type { CheckinMode, WorkLocation } from "./database.types";

export const CHECKIN_MODES: { value: CheckinMode; label: string }[] = [
  { value: "gps", label: "GPS only" },
  { value: "qr", label: "QR code only" },
  { value: "gps_or_qr", label: "Either GPS or QR code" },
  { value: "gps_and_qr", label: "Both GPS and QR code (strictest)" },
];

/** Readings vaguer than the largest allowed distance (50 m) can't show that someone is at the gate. */
const MAX_ACCURACY_M = 50;

export interface GpsReading {
  latitude: number;
  longitude: number;
  accuracy: number;
}

/** Last 10 digits of an Indian mobile number, accepting +91 / 0 prefixes and spaces. */
export function normalizePhone(value: string): string | null {
  const digits = value.replace(/\D/g, "").replace(/^(0|91)(?=\d{10}$)/, "");
  return /^\d{10}$/.test(digits) ? digits : null;
}

/** Forgiving match, so "Mahenthiran" is accepted for "G.MAHENTHIRAN". */
export function nameMatches(typed: string, registered: string): boolean {
  const clean = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}]/gu, "");
  const a = clean(typed);
  const b = clean(registered);
  return a === b ? a.length > 0 : a.length >= 3 && b.includes(a);
}

export function distanceMeters(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

type Place = Pick<WorkLocation, "name" | "latitude" | "longitude" | "radius_m" | "qr_token">;

export type Verification =
  | { ok: true; method: "gps" | "qr" | "gps_and_qr"; locationName: string; distance: number | null }
  | { ok: false; message: string };

export function verifyPresence(
  mode: CheckinMode,
  locations: Place[],
  gps: GpsReading | null,
  qrToken: string | null
): Verification {
  if (locations.length === 0) return { ok: false, message: "No work location is set up yet. Please tell the office." };

  const qrPlace = qrToken ? locations.find((l) => l.qr_token === qrToken) : undefined;
  if (qrPlace && (mode === "qr" || mode === "gps_or_qr")) {
    return { ok: true, method: "qr", locationName: qrPlace.name, distance: null };
  }
  if (mode === "qr" || (mode === "gps_and_qr" && !qrPlace)) {
    return { ok: false, message: "Scan the QR code at the factory with your phone camera, then try again." };
  }

  if (!gps || ![gps.latitude, gps.longitude, gps.accuracy].every(Number.isFinite)) {
    return { ok: false, message: "Your location is needed. Turn on GPS and allow location, then try again." };
  }
  if (gps.accuracy > MAX_ACCURACY_M) {
    return { ok: false, message: "GPS signal is weak. Move near a window or outside and try again." };
  }

  const nearest = (qrPlace ? [qrPlace] : locations)
    .map((place) => ({ place, distance: Math.round(distanceMeters(gps, place)) }))
    .sort((a, b) => a.distance - a.place.radius_m - (b.distance - b.place.radius_m))[0];
  if (nearest.distance > nearest.place.radius_m) {
    return { ok: false, message: `You are ${nearest.distance} m from ${nearest.place.name}. Come closer and try again.` };
  }
  return {
    ok: true,
    method: qrPlace ? "gps_and_qr" : "gps",
    locationName: nearest.place.name,
    distance: nearest.distance,
  };
}

/** Check-out for staff who work outside: any place is fine, but where they were is still recorded. */
export function verifyOutsideCheckout(locations: Place[], gps: GpsReading | null): Verification {
  if (!gps || ![gps.latitude, gps.longitude, gps.accuracy].every(Number.isFinite)) {
    return { ok: false, message: "Your location is needed. Turn on GPS and allow location, then try again." };
  }
  const nearest = locations
    .map((place) => ({ place, distance: Math.round(distanceMeters(gps, place)) }))
    .sort((a, b) => a.distance - b.distance)[0];
  const atOffice = nearest && nearest.distance <= nearest.place.radius_m;
  return {
    ok: true,
    method: "gps",
    locationName: atOffice ? nearest.place.name : "Outside",
    distance: nearest?.distance ?? null,
  };
}
