import Link from "next/link";
import { signIn } from "./actions";
import { FIELD, LoginCard } from "./card";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; redirectTo?: string }> }) {
  const { error, redirectTo } = await searchParams;
  return (
    <LoginCard note="Sign in with your team login" error={error && "Could not sign you in. Check your phone number and password."}>
      <form action={signIn} className="space-y-4">
        <input type="hidden" name="redirectTo" value={typeof redirectTo === "string" ? redirectTo : "/"} />
        <label className="block text-sm font-medium">
          Phone number
          <input className={FIELD} type="tel" name="phone" autoComplete="username" maxLength={20} placeholder="10-digit mobile number" required />
        </label>
        <label className="block text-sm font-medium">
          Password
          <input className={FIELD} type="password" name="password" autoComplete="current-password" required />
        </label>
        <button type="submit" className="control control-primary w-full">Sign in</button>
      </form>
      <Link href="/login/forgot" className="control w-full">Forgot password?</Link>
    </LoginCard>
  );
}
