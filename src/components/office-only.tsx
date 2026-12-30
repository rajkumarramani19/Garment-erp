"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** Sends visitors without an office login to the sign-in page. The data itself is protected by the database. */
export function OfficeOnly({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const { data } = createClient().auth.onAuthStateChange((_event, session) => {
      setReady(!!session);
      if (!session) {
        const here = window.location.pathname + window.location.search;
        router.replace(`/login?redirectTo=${encodeURIComponent(here)}`);
      }
    });
    return () => data.subscription.unsubscribe();
  }, [router]);

  return ready ? children : null;
}
