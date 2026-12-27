import { STORE_NAME } from "@/lib/store/config";

export interface LabelOrder {
  id: string;
  number: string;
  customer: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pin: string;
  phone: string;
  status: string;
  items: string;
  payment: string;
}

export function ShippingLabel({ order, courier, tracking, sender, heading }: { order: LabelOrder; courier: string; tracking: string; sender: string; heading: string }) {
  const length = (order.customer + order.line1 + order.line2 + order.city + order.state).length;
  const size = length > 180 ? " label-to-longest" : length > 120 ? " label-to-long" : "";
  return (
    <article className="label" aria-label={`Label for order ${order.number}`}>
      <div className="label-top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt={STORE_NAME} width={600} height={51} />
        <p className="label-sender">{sender}</p>
        <p className="label-heading">{heading}</p>
        <p className="label-order">Order No<br />{order.number}</p>
        {tracking && <p className="label-tracking">{courier ? `${courier} : ` : "Tracking ID : "}{tracking}</p>}
      </div>
      <div className={`label-to${size}`}>
        <p>TO :</p>
        <p>{order.customer}</p>
        <p>{order.line1},</p>
        <p>{[order.line2, order.city].filter(Boolean).join(", ")},</p>
        <p>{order.state}, India.</p>
        <p>Pin Code - {order.pin}</p>
        <p>Phone No : {order.phone}</p>
      </div>
      <div className="label-care">
        <svg viewBox="0 0 64 100" aria-hidden="true">
          <path d="M2 0h36L28 22h9L25 42l28-30H43L51 0h11q2 0 2 3v29c0 18-9 29-26 33v26h8q5 0 5 5t-5 4H18q-5 0-5-4t5-5h8V65C9 61 0 50 0 32V3q0-3 2-3z" />
        </svg>
        <p>PLEASE<br />HANDLE<br />WITH CARE</p>
      </div>
    </article>
  );
}
