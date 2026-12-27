"use client";

import { useState } from "react";
import { signOut } from "@/app/login/actions";
import { PALETTES } from "@/lib/store/appearance";
import { STORE_NAME } from "@/lib/store/config";
import { DEFAULT_SHIPPING, goalStore, noticeStore, profileStore, shippingError, shippingStore, type ShippingSettings } from "@/lib/store/settings";
import { useAppearance } from "./appearance";
import { useLive } from "./live";
import { Panel } from "./panel";

const TABS = { profile: "Profile", store: "Store", notifications: "Notifications", team: "Team" } as const;
type Tab = keyof typeof TABS;

export function SettingsTabs({ initial }: { initial: string }) {
  const [tab, setTab] = useState<Tab>(initial in TABS ? (initial as Tab) : "profile");
  return (
    <>
      <div className="seg mb-4 w-full sm:w-fit" role="group" aria-label="Settings section">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button key={t} type="button" className="flex-auto !px-2 sm:!px-6" aria-pressed={tab === t} onClick={() => setTab(t)}>{TABS[t]}</button>
        ))}
      </div>
      <div className="grid gap-4">
        {tab === "profile" && <><ProfilePanel /><AppearancePanel /></>}
        {tab === "store" && <><GoalPanel /><ShippingPanel /><ConnectionsPanel /></>}
        {tab === "notifications" && <NoticesPanel />}
        {tab === "team" && <TeamPanel />}
      </div>
    </>
  );
}

const savedText = (remembered: boolean) => (remembered ? "Saved on this device." : "Applied for now. This browser will forget it when you reload.");

function Status({ text, bad }: { text: string; bad?: boolean }) {
  return <p role="status" className="mt-3 text-sm font-medium empty:hidden" style={{ color: bad ? "var(--bad)" : "var(--good)" }}>{text}</p>;
}

function Field({ label, hint, ...input }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input className="control mt-1 w-full !text-base read-only:opacity-75" {...input} />
      {hint && <span className="muted mt-1 block font-normal">{hint}</span>}
    </label>
  );
}

function ProfilePanel() {
  const { phone } = useLive();
  const { name } = profileStore.use();
  const [draft, setDraft] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const shown = name || "Store owner";
  return (
    <Panel title="Your profile" note="How you appear to your team">
      <div className="mb-5 flex items-center gap-4">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[var(--tile-1)] text-lg font-semibold uppercase text-[#14202a]">{initialsOf(shown)}</span>
        <p><strong className="block text-lg">{shown}</strong><span className="muted text-sm">Owner · {STORE_NAME}</span></p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Full name" name="name" maxLength={60} autoComplete="name" placeholder="Your name" value={draft ?? name} onChange={(e) => setDraft(e.target.value)} />
        <Field label="Phone number" readOnly value={phone} hint="The number you sign in with" />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="control control-primary disabled:opacity-50" disabled={draft === null || draft.trim() === name} onClick={() => { setMessage(savedText(profileStore.save({ name: (draft ?? "").trim() }))); setDraft(null); }}>Save</button>
        <form action={signOut}><button type="submit" className="control">Sign out</button></form>
      </div>
      <Status text={message} />
    </Panel>
  );
}

export const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => [...w][0]).slice(0, 2).join("");

function AppearancePanel() {
  const { theme, palette, setTheme, setPalette } = useAppearance();
  return (
    <Panel title="Appearance" note="Applies straight away, on this device">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm"><strong className="block">Theme</strong><span className="muted">Dark is easier on the eyes in the evening</span></p>
        <div className="seg" role="group" aria-label="Light or dark">
          {(["light", "dark"] as const).map((t) => (
            <button key={t} type="button" aria-pressed={theme === t} onClick={() => setTheme(t)}>{t === "light" ? "Light" : "Dark"}</button>
          ))}
        </div>
      </div>
      <p className="mb-2 mt-4 border-t border-[var(--line)] pt-4 text-sm font-bold">Colour</p>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5" role="group" aria-label="Colour">
        {PALETTES.map((p) => (
          <button key={p.id} type="button" aria-pressed={palette === p.id} onClick={() => setPalette(p.id)} className="choice">
            <span className="grid h-9 w-9 shrink-0 grid-cols-2 overflow-hidden rounded-[10px]" aria-hidden="true">
              {p.swatch.map((c) => <span key={c} style={{ background: c }} />)}
            </span>
            {p.label}
            {palette === p.id && <span className="ml-auto" aria-hidden="true">✓</span>}
          </button>
        ))}
      </div>
    </Panel>
  );
}

function GoalPanel() {
  const { goal } = goalStore.use();
  const [draft, setDraft] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  return (
    <Panel title="Monthly sales goal" note="Used by the Sales performance dial on Home">
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-full sm:w-72">
          <Field label="Goal in rupees" name="goal" inputMode="numeric" maxLength={14} placeholder="Last month's total" value={draft ?? (goal ? goal.toLocaleString("en-IN") : "")} onChange={(e) => setDraft(e.target.value.replace(/[^\d,]/g, ""))} />
        </div>
        <button type="button" className="control control-primary disabled:opacity-50" disabled={draft === null} onClick={() => { setMessage(savedText(goalStore.save({ goal: Number((draft ?? "").replace(/\D/g, "")) }))); setDraft(null); }}>Save goal</button>
      </div>
      <p className="muted mt-2 text-sm">Leave it empty to compare with last month.</p>
      <Status text={message} />
    </Panel>
  );
}

const FIELDS: { key: keyof ShippingSettings; label: string; hint: string; max: number }[] = [
  { key: "courier", label: "Courier", hint: "Filled in for you on the Shipping page", max: 40 },
  { key: "trackUrl", label: "Courier's tracking page", hint: "Opened by Track parcel and sent to customers. Leave empty for none.", max: 200 },
  { key: "sender", label: "Sender line on labels", hint: "Printed under your logo", max: 45 },
  { key: "heading", label: "Heading on labels", hint: "The large line, such as PRIORITY CUSTOMER", max: 20 },
];

function ShippingPanel() {
  const saved = shippingStore.use();
  const [edits, setEdits] = useState<Partial<ShippingSettings>>({});
  const [message, setMessage] = useState({ text: "", bad: false });
  const draft = { ...saved, ...edits };
  const changed = FIELDS.some((f) => draft[f.key] !== saved[f.key]);

  function save() {
    const next = Object.fromEntries(FIELDS.map((f) => [f.key, draft[f.key].trim()])) as ShippingSettings;
    const error = shippingError(next);
    if (error) return setMessage({ text: error, bad: true });
    setMessage({ text: savedText(shippingStore.save(next)), bad: false });
    setEdits({});
  }

  return (
    <Panel title="Shipping and labels" note="Used on the Shipping page and printed on every label">
      <div className="grid gap-4 md:grid-cols-2">
        {FIELDS.map((f) => (
          <Field key={f.key} label={f.label} hint={f.hint} name={f.key} value={draft[f.key]} maxLength={f.max} inputMode={f.key === "trackUrl" ? "url" : undefined} onChange={(e) => setEdits({ ...edits, [f.key]: e.target.value })} />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="control control-primary disabled:opacity-50" disabled={!changed} onClick={save}>Save details</button>
        <button type="button" className="control" onClick={() => setEdits(DEFAULT_SHIPPING)}>Use original details</button>
      </div>
      <Status {...message} />
    </Panel>
  );
}

const CONNECTIONS = [
  { name: "Shopify", use: "Orders, products, customers and tracking IDs" },
  { name: "WATI (WhatsApp)", use: "Customer messages and shipping updates" },
  { name: "Instagram", use: "Followers, posts, stories and messages" },
  { name: "Meta Ads", use: "Ad spend and profit" },
  { name: "Google Ads", use: "Ad spend and profit" },
];

function ConnectionsPanel() {
  return (
    <Panel title="Connections" note="These get linked once the app is online">
      <ul>
        {CONNECTIONS.map((c) => (
          <li key={c.name} className="flex items-center justify-between gap-3 border-t border-[var(--line)] py-3 text-sm first:border-0 first:pt-0 last:pb-0">
            <span><span className="block font-medium">{c.name}</span><span className="muted">{c.use}</span></span>
            <span className="well shrink-0 px-3 py-1 font-medium">Not connected</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const NOTICES = [
  { key: "orders", label: "New orders", hint: "When a customer places an order" },
  { key: "waiting", label: "Orders waiting", hint: "When an open order has waited over 12 hours" },
  { key: "stock", label: "Stock", hint: "When a product is running low or out of stock" },
  { key: "messages", label: "Customer messages", hint: "When someone writes on WhatsApp or Instagram" },
] as const;

function NoticesPanel() {
  const settings = noticeStore.use();
  return (
    <Panel title="Notifications" note="What the bell shows, on this device">
      {NOTICES.map((n) => (
        <label key={n.key} className="flex cursor-pointer items-center justify-between gap-4 border-t border-[var(--line)] py-3 text-sm first-of-type:border-0">
          <span><span className="block font-medium">{n.label}</span><span className="muted">{n.hint}</span></span>
          <input type="checkbox" role="switch" className="switch" checked={settings[n.key]} onChange={(e) => noticeStore.save({ [n.key]: e.target.checked })} />
        </label>
      ))}
    </Panel>
  );
}

function TeamPanel() {
  const { phone } = useLive();
  const { name } = profileStore.use();
  return (
    <Panel title="Team" note="Who can open this app">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="min-w-0"><span className="block font-medium">{name || "Store owner"} (you)</span><span className="muted block truncate">{phone}</span></span>
        <span className="well shrink-0 px-3 py-1 font-medium">Owner</span>
      </div>
      <p className="muted mt-4 border-t border-[var(--line)] pt-4 text-sm">You will be able to add your team here when the app goes online. Only people you add can sign in.</p>
    </Panel>
  );
}
