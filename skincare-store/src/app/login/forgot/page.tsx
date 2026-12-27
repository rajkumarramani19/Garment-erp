import Link from "next/link";
import { FIELD, LoginCard } from "../card";
import { askAdmin } from "./actions";

const ERRORS = new Map([
  ["phone", "That phone number doesn't look right. Use your 10-digit mobile number."],
  ["service", "Your request could not be sent. Please call your admin."],
]);

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { error, sent } = await searchParams;
  if (sent) {
    return (
      <LoginCard note="Request sent">
        <p>If your number has a login, your admin can now see that you need a new password. They will set one and give it to you.</p>
        <Link href="/login" className="control control-primary w-full">Back to sign in</Link>
      </LoginCard>
    );
  }
  return (
    <LoginCard note="Forgot your password? Ask your admin for a new one." error={ERRORS.get(String(error))}>
      <form action={askAdmin} className="space-y-4">
        <label className="block text-sm font-medium">
          Phone number
          <input className={FIELD} type="tel" name="phone" autoComplete="username" maxLength={20} placeholder="10-digit mobile number" required />
        </label>
        <button type="submit" className="control control-primary w-full">Ask admin</button>
      </form>
      <Link href="/login" className="control w-full">Back to sign in</Link>
    </LoginCard>
  );
}
