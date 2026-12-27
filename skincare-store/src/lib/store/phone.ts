/** A typed number as +<country><number>, or null when it can't be a phone number. Ten digits are taken as Indian. */
export function toFullPhone(typed: string): string | null {
  const text = typed.trim();
  if (/[^\d\s().+-]/.test(text)) return null;
  const digits = text.replace(/\D/g, "");
  if (text.startsWith("+")) return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
  const local = digits.replace(/^(0091|91(?=\d{10}$)|0(?=\d{10}$))/, "");
  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null;
}

/** "919876543210" as "+91 98765 43210"; other countries keep their digits together. */
export function showPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  return /^91\d{10}$/.test(digits) ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}` : `+${digits}`;
}
