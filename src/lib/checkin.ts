import type { CheckinMode } from "./database.types";

export const CHECKIN_MODES: { value: CheckinMode; label: string }[] = [
  { value: "gps", label: "GPS only" },
  { value: "qr", label: "QR code only" },
  { value: "gps_or_qr", label: "Either GPS or QR code" },
  { value: "gps_and_qr", label: "Both GPS and QR code (strictest)" },
];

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
