import Link from "next/link";
import { staffSetup } from "../actions";

const FIELDS = [
  { name: "phone", label: "Phone number", type: "tel", autoComplete: "tel" },
  { name: "name", label: "Your name", type: "text", autoComplete: "name" },
  { name: "password", label: "Choose a password", type: "password", autoComplete: "new-password" },
  { name: "confirm", label: "Type the password again", type: "password", autoComplete: "new-password" },
];

export default async function StaffSetupPage({
  searchParams,
}: {
  searchParams: Promise<{ qr?: string; error?: string }>;
}) {
  const { qr = "", error } = await searchParams;

  return (
    <>
      <div className="text-center">
        <h1 className="text-2xl font-semibold">Create your password</h1>
        <p className="mt-1 text-sm text-slate-500">Use the phone number and name the office registered for you.</p>
      </div>
      <form action={staffSetup} className="card space-y-4">
        <input type="hidden" name="qr" value={qr} />
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {FIELDS.map((f) => (
          <div key={f.name}>
            <label className="label" htmlFor={f.name}>
              {f.label}
            </label>
            <input
              className="input text-base"
              id={f.name}
              name={f.name}
              type={f.type}
              autoComplete={f.autoComplete}
              minLength={f.type === "password" ? 4 : undefined}
              required
            />
          </div>
        ))}
        <button type="submit" className="btn-primary w-full py-3 text-base">
          Save and continue
        </button>
      </form>
      <Link
        href={qr ? `/checkin?qr=${encodeURIComponent(qr)}` : "/checkin"}
        className="block text-center text-sm text-brand-600 hover:underline"
      >
        Already have a password? Sign in
      </Link>
    </>
  );
}
