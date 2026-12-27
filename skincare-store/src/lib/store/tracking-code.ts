const LOOKS_RIGHT = /^(?=(?:.*\d){4})[A-Z0-9-]{7,30}$/i;
const ID_NAMES = /^(awb|awbno|awb_?no|tracking|tracking_?(id|no|number)|track|consignment|cn|docket|shipment|id|no)$/i;

/**
 * Tracking IDs that a scanned code may hold. Couriers print the bare number, a link with the number in it,
 * or several details together, so there can be more than one for the person to choose from.
 */
export function trackingIdsIn(scanned: string): string[] {
  const text = scanned.replace(/[\u0000-\u001f]+/g, " ").trim();
  if (/^[A-Z0-9-]{5,30}$/i.test(text) && /\d/.test(text)) return [text];
  if (/^https?:\/\//i.test(text) && URL.canParse(text)) {
    const url = new URL(text);
    const named = [...url.searchParams].filter(([name, value]) => ID_NAMES.test(name) && LOOKS_RIGHT.test(value)).map(([, value]) => value);
    if (named.length) return [...new Set(named)];
    return [...new Set([...url.searchParams.values(), ...url.pathname.split("/")].filter((part) => LOOKS_RIGHT.test(part)))];
  }
  return [...new Set(text.split(/[\s|,;:=]+/).filter((part) => LOOKS_RIGHT.test(part)))];
}
