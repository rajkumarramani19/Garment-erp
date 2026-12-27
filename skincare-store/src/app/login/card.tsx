import { STORE_NAME } from "@/lib/store/config";

export const FIELD = "control mt-1 w-full !justify-start !text-base";

/** The frame shared by the sign-in and forgot-password pages. */
export function LoginCard({ note, error, children }: { note: string; error?: string; children: React.ReactNode }) {
  return (
    <main className="store flex min-h-screen items-center justify-center p-4">
      <div className="panel w-full max-w-sm space-y-4 p-6">
        <div>
          <h1>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt={STORE_NAME} width={600} height={51} className="logo mb-4 h-auto w-56" />
          </h1>
          <p className="muted text-sm">{note}</p>
        </div>
        {error && <p role="alert" className="text-sm font-medium" style={{ color: "var(--bad)" }}>{error}</p>}
        {children}
      </div>
    </main>
  );
}
