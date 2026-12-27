"use client";

import { useState } from "react";
import { timeAgo } from "@/lib/store/live";
import { profileStore } from "@/lib/store/settings";
import { ignoreRequest, setMemberPassword } from "@/lib/store/team-actions";
import { MIN_PASSWORD, type TeamMember } from "@/lib/store/team-types";
import { useLive } from "./live";
import { Panel } from "./panel";

// no letters or numbers that look alike, so it can be read out over the phone
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
function makePassword(): string {
  const limit = 256 - (256 % LETTERS.length);
  let out = "";
  while (out.length < 12) for (const n of crypto.getRandomValues(new Uint8Array(16))) if (n < limit && out.length < 12) out += LETTERS[n % LETTERS.length];
  return out.match(/.{4}/g)!.join("-");
}

export function TeamPanel() {
  const { phone, admin, team } = useLive();
  const { name } = profileStore.use();
  const others = team.filter((m) => m.phone !== phone);
  return (
    <Panel title="Team" note="Who can open this app">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="min-w-0"><span className="block font-medium">{name || (admin ? "Store owner" : "You")} (you)</span><span className="muted block truncate">{phone}</span></span>
        <span className="well shrink-0 px-3 py-1 font-medium">{admin ? "Admin" : "Team"}</span>
      </div>
      {others.length > 0 && <ul>{others.map((m) => <Member key={m.id} member={m} />)}</ul>}
      <p className="muted mt-4 border-t border-[var(--line)] pt-4 text-sm">
        {admin ? "Only people you add can sign in. Adding someone from here comes when the app goes online." : "Only the admin can change the team and passwords."}
      </p>
    </Panel>
  );
}

function Member({ member }: { member: TeamMember }) {
  const { now } = useLive();
  const [draft, setDraft] = useState<string | null>(null);
  const [given, setGiven] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState(false);
  const who = member.name || member.phone;

  async function run(work: () => Promise<string | null>, done: () => void) {
    setBusy(true);
    setError("");
    const problem = await work().catch(() => "That didn't work. Please try again.");
    setBusy(false);
    if (problem) setError(problem);
    else done();
  }
  const save = () => draft !== null && run(() => setMemberPassword(member.id, draft), () => { setGiven(draft); setDraft(null); });
  async function copy() {
    try {
      await navigator.clipboard.writeText(given);
      setCopied("Copied.");
    } catch {
      setCopied("Could not copy. Press and hold the password to copy it.");
    }
  }

  return (
    <li data-member className="mt-4 border-t border-[var(--line)] pt-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="min-w-0">
          <span className="block font-medium">{who}</span>
          <span className="muted block">{member.name && `${member.phone} · `}{member.admin ? "Admin" : "Team"}</span>
          {member.askedAt && <span className="chip mt-1.5 inline-block text-xs leading-6" style={{ background: "var(--chip-warn)", color: "var(--ink)" }}>Asked for a new password, {timeAgo(member.askedAt, Math.max(now, member.askedAt)).toLowerCase()}</span>}
        </span>
        {draft === null && (
          <span className="flex flex-wrap gap-2">
            {member.askedAt && <button type="button" className="control disabled:opacity-50" disabled={busy} onClick={() => run(() => ignoreRequest(member.id), () => {})}>Ignore</button>}
            <button type="button" className={member.askedAt ? "control control-primary" : "control"} disabled={busy} onClick={() => { setDraft(makePassword()); setGiven(""); setCopied(""); setError(""); }}>Set new password</button>
          </span>
        )}
      </div>
      {draft !== null && (
        <div className="well mt-3 p-4">
          <label className="block font-medium">
            New password for {who}
            <input className="control mt-1 w-full !justify-start !text-base" value={draft} maxLength={72} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => setDraft(e.target.value)} />
          </label>
          <p className="muted mt-1">Keep this one, or type your own. At least {MIN_PASSWORD} letters or numbers.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="control control-primary disabled:opacity-50" disabled={busy || draft.length < MIN_PASSWORD} onClick={save}>{busy ? "Saving…" : "Save password"}</button>
            <button type="button" className="control" disabled={busy} onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </div>
      )}
      {given && (
        <div className="well mt-3 p-4" role="status">
          <p>New password saved. Give it to {who} yourself. It is only shown now.</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <strong className="select-all break-all text-lg">{given}</strong>
            <button type="button" className="control" onClick={copy}>Copy</button>
            <button type="button" className="control" onClick={() => setGiven("")}>Hide</button>
          </div>
          {copied && <p className="muted mt-2">{copied}</p>}
        </div>
      )}
      {error && <p role="alert" className="mt-2 font-medium" style={{ color: "var(--bad)" }}>{error}</p>}
    </li>
  );
}
