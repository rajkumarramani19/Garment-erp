const ITERATIONS = 600_000;

/**
 * Turns a password into the key that is sent to the server, slowly on purpose: it makes guessing passwords
 * from a leaked database expensive. It runs on the phone because the free Cloudflare plan allows too little
 * CPU for it. Changing the salt or iterations invalidates every password.
 */
export async function passwordKey(kind: "office" | "staff", login: string, password: string): Promise<string> {
  const encode = (s: string) => new TextEncoder().encode(s);
  const base = await crypto.subtle.importKey("raw", encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: encode(`staff-attendance:${kind}:${login}`), iterations: ITERATIONS },
    base,
    256
  );
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function newPassword(data: FormData, minLength: number): string {
  const password = String(data.get("password") ?? "");
  if (password.length < minLength) throw new Error(`Use at least ${minLength} characters for the password.`);
  if (password !== data.get("confirm")) throw new Error("The two passwords are different.");
  return password;
}
