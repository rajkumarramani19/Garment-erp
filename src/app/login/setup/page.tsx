"use client";

import Link from "next/link";
import { clientPage } from "@/components/client-page";
import { Notice } from "@/components/notice";
import { setUpOffice } from "@/lib/office-auth";
import { submit } from "@/lib/page-store";

const FIELDS = [
  { name: "code", label: "Setup code", type: "text", autoComplete: "off" },
  { name: "email", label: "Your email", type: "email", autoComplete: "username" },
  { name: "password", label: "Choose a password (8 or more characters)", type: "password", autoComplete: "new-password" },
  { name: "confirm", label: "Type the password again", type: "password", autoComplete: "new-password" },
];

export default clientPage(async () => (
  <div className="flex min-h-dvh items-center justify-center bg-brand-800 px-4">
    <div className="w-full max-w-sm">
      <h1 className="mb-6 text-center text-2xl font-bold !text-white">Create your office login</h1>
      <form onSubmit={submit(setUpOffice)} className="card space-y-4 border-0 p-6">
        <Notice />
        {FIELDS.map((f) => (
          <div key={f.name}>
            <label className="label" htmlFor={f.name}>
              {f.label}
            </label>
            <input
              className="input"
              id={f.name}
              name={f.name}
              type={f.type}
              autoComplete={f.autoComplete}
              minLength={f.type === "password" ? 8 : undefined}
              required
            />
          </div>
        ))}
        <button type="submit" className="btn-primary w-full">
          Save and open the app
        </button>
      </form>
      <p className="mt-4 text-center">
        <Link href="/login" className="inline-block min-h-11 px-4 py-2 text-brand-100 hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  </div>
));
