import { cookies } from "next/headers";
import Link from "next/link";
import { showPhone } from "@/lib/store/phone";
import { FIELD, LoginCard } from "../card";
import { changeNumber, sendCode, setPassword } from "./actions";
import { MIN_PASSWORD, RESET_COOKIE, RESET_ERRORS, type ResetError } from "./rules";

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const { error: key } = await searchParams;
  const error = typeof key === "string" && Object.hasOwn(RESET_ERRORS, key) ? RESET_ERRORS[key as ResetError] : undefined;
  const phone = (await cookies()).get(RESET_COOKIE)?.value;

  if (!phone) {
    return (
      <LoginCard note="Forgot your password? We will send a code to your phone." error={error}>
        <form action={sendCode} className="space-y-4">
          <label className="block text-sm font-medium">
            Phone number
            <input className={FIELD} type="tel" name="phone" autoComplete="username" maxLength={20} placeholder="10-digit mobile number" required />
          </label>
          <button type="submit" className="control control-primary w-full">Send code</button>
        </form>
        <Link href="/login" className="control w-full">Back to sign in</Link>
      </LoginCard>
    );
  }
  return (
    <LoginCard note={`If ${showPhone(phone)} has a login, a code is on its way by SMS.`} error={error}>
      <form action={setPassword} className="space-y-4">
        <label className="block text-sm font-medium">
          Code from the SMS
          <input className={FIELD} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} required />
        </label>
        <label className="block text-sm font-medium">
          New password
          <input className={FIELD} type="password" name="password" autoComplete="new-password" minLength={MIN_PASSWORD} required />
          <span className="muted mt-1 block font-normal">At least {MIN_PASSWORD} letters or numbers</span>
        </label>
        <label className="block text-sm font-medium">
          New password again
          <input className={FIELD} type="password" name="again" autoComplete="new-password" minLength={MIN_PASSWORD} required />
        </label>
        <button type="submit" className="control control-primary w-full">Save and sign in</button>
      </form>
      <div className="grid grid-cols-2 gap-2">
        <form action={sendCode}>
          <input type="hidden" name="phone" value={phone} />
          <button type="submit" className="control w-full">New code</button>
        </form>
        <form action={changeNumber}><button type="submit" className="control w-full">Change number</button></form>
      </div>
      <p className="muted text-sm">No code after a minute? Ask the shop owner to set a new password for you.</p>
    </LoginCard>
  );
}
