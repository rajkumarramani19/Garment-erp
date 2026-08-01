"use client";

import { useState, useTransition } from "react";
import { ORDER_STATUSES } from "@/lib/constants";
import type { Order } from "@/lib/database.types";

export function OrderForm({
  order,
  action,
}: {
  order?: Order;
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

      <div>
        <label className="label" htmlFor="style_number">
          Style / Lot number
        </label>
        <input
          className="input"
          id="style_number"
          name="style_number"
          defaultValue={order?.style_number}
          required
        />
      </div>

      <div>
        <label className="label" htmlFor="lot_number">
          Lot number (optional)
        </label>
        <input className="input" id="lot_number" name="lot_number" defaultValue={order?.lot_number ?? ""} />
      </div>

      <div>
        <label className="label" htmlFor="customer">
          Customer
        </label>
        <input className="input" id="customer" name="customer" defaultValue={order?.customer} required />
      </div>

      <div>
        <label className="label" htmlFor="order_qty">
          Order quantity
        </label>
        <input
          className="input"
          type="number"
          min={1}
          id="order_qty"
          name="order_qty"
          defaultValue={order?.order_qty}
          required
        />
      </div>

      <div>
        <label className="label" htmlFor="budgeted_cost_per_piece">
          Budgeted cost / piece
        </label>
        <input
          className="input"
          type="number"
          step="0.01"
          min={0}
          id="budgeted_cost_per_piece"
          name="budgeted_cost_per_piece"
          defaultValue={order?.budgeted_cost_per_piece}
        />
      </div>

      <div>
        <label className="label" htmlFor="order_value">
          Order value
        </label>
        <input
          className="input"
          type="number"
          step="0.01"
          min={0}
          id="order_value"
          name="order_value"
          defaultValue={order?.order_value}
        />
      </div>

      <div>
        <label className="label" htmlFor="status">
          Status
        </label>
        <select className="input" id="status" name="status" defaultValue={order?.status ?? "Booked"}>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label" htmlFor="ship_date">
          Ship date
        </label>
        <input
          className="input"
          type="date"
          id="ship_date"
          name="ship_date"
          defaultValue={order?.ship_date ?? ""}
        />
      </div>

      <div className="col-span-full">
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Saving..." : order ? "Save changes" : "Create order"}
        </button>
      </div>
    </form>
  );
}
