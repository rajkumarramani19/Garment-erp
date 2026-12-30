"use client";

import { useSyncExternalStore } from "react";
import { getNotice, onNotice } from "@/lib/page-store";

/** Shows why the last form on this page could not be saved. */
export function Notice() {
  const message = useSyncExternalStore(onNotice, getNotice, () => "");
  return message ? (
    <p role="alert" className="rounded-2xl bg-thread-50 px-4 py-3 text-thread-700">
      {message}
    </p>
  ) : null;
}
