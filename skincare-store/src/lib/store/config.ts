export const STORE_NAME = "The Lush Rituals";
/** What the assistant is called on screen and calls itself. The code calls it Jarvis. */
export const ASSISTANT_NAME = "Raj";
/** Day boundaries ("today", "this month") follow this timezone. India has no DST, so a fixed offset is safe. */
export const STORE_TIMEZONE = "Asia/Kolkata";
export const STORE_UTC_OFFSET_MINUTES = 330;
/** Delivery promise used for the "on time" figure. */
export const PROMISED_DELIVERY_DAYS = 5;
/** Printed under the logo on every shipping label. */
export const LABEL_SENDER = "TIRUPUR-01 PH: 9952519115";
export const LABEL_HEADING = "PRIORITY CUSTOMER";
/** Default courier. Its tracking page takes the ID by hand, so the app copies the ID before opening it. */
export const COURIER = { name: "ST Courier", trackUrl: "https://stcourier.com/track/shipment" };
/** A product is "running low" when its stock lasts this many days or less at the recent pace. */
export const LOW_STOCK_DAYS = 14;
