import { OrderForm } from "@/components/orders/order-form";
import { createOrder } from "../actions";

export default function NewOrderPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">New order</h1>
      <OrderForm action={createOrder} />
    </div>
  );
}
