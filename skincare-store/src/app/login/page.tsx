import { STORE_NAME } from "@/lib/store/config";
import { signIn } from "./actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; redirectTo?: string }>;
}) {
  const { error, redirectTo } = await searchParams;
  return (
    <main className="store flex min-h-screen items-center justify-center p-4">
      <form action={signIn} className="panel w-full max-w-sm space-y-4 p-6">
        <div>
          <h1>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt={STORE_NAME} width={600} height={51} className="logo mb-4 h-auto w-56" />
          </h1>
          <p className="muted text-sm">Sign in with your team login</p>
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium" style={{ color: "var(--bad)" }}>
            Could not sign you in. Check your phone number and password.
          </p>
        )}
        <input type="hidden" name="redirectTo" value={typeof redirectTo === "string" ? redirectTo : "/"} />
        <label className="block text-sm font-medium">
          Phone number
          <input className="control mt-1 w-full !justify-start !text-base" type="tel" name="phone" autoComplete="username" maxLength={20} placeholder="10-digit mobile number" required />
        </label>
        <label className="block text-sm font-medium">
          Password
          <input className="control mt-1 w-full !justify-start !text-base" type="password" name="password" autoComplete="current-password" required />
        </label>
        <button type="submit" className="control control-primary w-full">Sign in</button>
      </form>
    </main>
  );
}
