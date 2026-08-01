import { signIn } from "./actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; redirectTo?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold text-slate-900">Garment ERP</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in to continue</p>
        </div>

        <form action={signIn} className="card space-y-4">
          <input type="hidden" name="redirectTo" value={params.redirectTo ?? "/dashboard"} />

          {params.error && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{params.error}</p>
          )}

          <div>
            <label className="label" htmlFor="email">
              Email
            </label>
            <input className="input" type="email" id="email" name="email" required autoFocus />
          </div>

          <div>
            <label className="label" htmlFor="password">
              Password
            </label>
            <input className="input" type="password" id="password" name="password" required />
          </div>

          <button type="submit" className="btn-primary w-full">
            Sign in
          </button>
        </form>
      </div>
    </div>
  );
}
