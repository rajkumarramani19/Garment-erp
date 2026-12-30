import { signIn } from "./actions";

const ERRORS: Record<string, string> = {
  failed: "Could not sign in. Check your email and password.",
  private: "This app is private. Only its owner can sign in.",
};

const INPUT =
  "w-full rounded-md border border-cyan-400/30 bg-cyan-950/30 px-3 py-2 text-base focus:border-cyan-300 focus:outline-none";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form action={signIn} className="w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-semibold">My Agent</h1>
        {error && <p className="text-sm text-red-400">{ERRORS[error] ?? ERRORS.failed}</p>}
        <label className="block space-y-1 text-sm">
          <span>Email</span>
          <input className={INPUT} type="email" name="email" autoComplete="username" required autoFocus />
        </label>
        <label className="block space-y-1 text-sm">
          <span>Password</span>
          <input className={INPUT} type="password" name="password" autoComplete="current-password" required />
        </label>
        <button type="submit" className="w-full rounded-md bg-cyan-400 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-300">
          Sign in
        </button>
      </form>
    </main>
  );
}
