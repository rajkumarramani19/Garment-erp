"use client";

import { useState, useTransition } from "react";
import { PRODUCTION_STAGES } from "@/lib/constants";

interface OrderOption {
  id: string;
  style_number: string;
  lot_number: string | null;
}

export function StageEntryForm({
  orders,
  action,
}: {
  orders: OrderOption[];
  action: (formData: FormData) => Promise<void>;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="card grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2"
      action={(formData) => {
        setError(null);
        startTransition(async () => {
          try {
            await action(formData);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Something went wrong");
          }
        });
      }}
    >
      {error && (
        <p className="col-span-full rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      <div className="col-span-full">
        <label className="label" htmlFor="order_id">
          Order
        </label>
        <select className="input" id="order_id" name="order_id" required>
          <option value="">Select order...</option>
          {orders.map((o) => (
            <option key={o.id} value={o.id}>
              {o.style_number}
              {o.lot_number ? ` / ${o.lot_number}` : ""}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label" htmlFor="stage">
          Stage
        </label>
        <select className="input" id="stage" name="stage" required>
          {PRODUCTION_STAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label" htmlFor="contractor_name">
          Contractor / team name
        </label>
        <input className="input" id="contractor_name" name="contractor_name" required />
      </div>

      <div>
        <label className="label" htmlFor="entry_date">
          Date
        </label>
        <input
          className="input"
          type="date"
          id="entry_date"
          name="entry_date"
          defaultValue={new Date().toISOString().slice(0, 10)}
          required
        />
      </div>

      <div>
        <label className="label" htmlFor="qty_done">
          Quantity done
        </label>
        <input className="input" type="number" min={0} id="qty_done" name="qty_done" required />
      </div>

      <div>
        <label className="label" htmlFor="qty_rejected">
          Rejected quantity
        </label>
        <input className="input" type="number" min={0} id="qty_rejected" name="qty_rejected" defaultValue={0} />
      </div>

      <div>
        <label className="label" htmlFor="qty_rework">
          Rework quantity
        </label>
        <input className="input" type="number" min={0} id="qty_rework" name="qty_rework" defaultValue={0} />
      </div>

      <div className="col-span-full">
        <label className="label" htmlFor="notes">
          Notes (optional)
        </label>
        <textarea className="input" id="notes" name="notes" rows={2} />
      </div>

      <div className="col-span-full">
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Submitting..." : "Submit for approval"}
        </button>
        <p className="mt-2 text-xs text-slate-500">
          New entries start as &quot;pending&quot; and won&apos;t count toward contractor pay until you approve
          them.
        </p>
      </div>
    </form>
  );
}
