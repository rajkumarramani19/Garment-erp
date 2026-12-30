"use client";

import { clientPage } from "@/components/client-page";
import { Notice } from "@/components/notice";
import { APP_COMPANIES, APP_NAME } from "@/lib/constants";
import { signIn } from "@/lib/office-auth";
import { submit } from "@/lib/page-store";

export default clientPage(async (params) => {

  return (
    <div className="flex min-h-dvh items-center justify-center bg-brand-800 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold !text-white">{APP_NAME}</h1>
          <p className="mt-1 text-brand-100">{APP_COMPANIES}</p>
        </div>

        <form onSubmit={submit(signIn)} className="card space-y-4 border-0 p-6">
          <input type="hidden" name="redirectTo" value={params.redirectTo ?? "/attendance"} />

          <Notice />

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
});
