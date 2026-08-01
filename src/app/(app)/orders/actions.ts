"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/constants";

function num(formData: FormData, key: string): number {
  const v = formData.get(key);
  return v ? Number(v) : 0;
}

function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  return v ? String(v) : null;
}

export async function createOrder(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from("orders")
    .insert({
      style_number: String(formData.get("style_number")),
      lot_number: str(formData, "lot_number"),
      customer: String(formData.get("customer")),
      order_qty: num(formData, "order_qty"),
      budgeted_cost_per_piece: num(formData, "budgeted_cost_per_piece"),
      order_value: num(formData, "order_value"),
      status: (str(formData, "status") as OrderStatus) ?? "Booked",
      ship_date: str(formData, "ship_date"),
      created_by: user?.id,
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/orders");
  redirect(`/orders/${data.id}`);
}

export async function updateOrder(orderId: string, formData: FormData) {
  const supabase = await createClient();

  const nextStatus = str(formData, "status") as OrderStatus | null;
  if (nextStatus && !ORDER_STATUSES.includes(nextStatus)) {
    throw new Error("Invalid status");
  }

  const { error } = await supabase
    .from("orders")
    .update({
      style_number: String(formData.get("style_number")),
      lot_number: str(formData, "lot_number"),
      customer: String(formData.get("customer")),
      order_qty: num(formData, "order_qty"),
      budgeted_cost_per_piece: num(formData, "budgeted_cost_per_piece"),
      order_value: num(formData, "order_value"),
      status: nextStatus ?? "Booked",
      ship_date: str(formData, "ship_date"),
    })
    .eq("id", orderId);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
}
