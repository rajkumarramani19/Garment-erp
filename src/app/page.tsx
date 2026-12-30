"use client";

import { Redirect } from "@/components/redirect";

/** The attendance page asks for an office login when there isn't one. */
export default function Home() {
  return <Redirect to="/attendance" />;
}
