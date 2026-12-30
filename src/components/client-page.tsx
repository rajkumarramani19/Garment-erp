"use client";

import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ApiError } from "@/lib/api";
import { errorText, registerPage, setNotice } from "@/lib/page-store";

export type PageParams = Record<string, string | undefined>;
type Render = (params: PageParams) => Promise<ReactNode>;

/** Turns "load the data, return the page" into a page that does its loading in the browser. */
export function clientPage(render: Render) {
  return function ClientPage() {
    return (
      <Suspense fallback={<Loading />}>
        <Loader render={render} />
      </Suspense>
    );
  };
}

function Loading() {
  return <p className="p-8 text-center text-slate-500">Loading...</p>;
}

function Loader({ render }: { render: Render }) {
  const router = useRouter();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const [content, setContent] = useState<ReactNode>(null);
  const [error, setError] = useState("");
  const latest = useRef(0);

  const load = useCallback(async () => {
    const turn = ++latest.current;
    try {
      const next = await render(Object.fromEntries(new URLSearchParams(query)));
      if (turn !== latest.current) return; // a newer load has started
      setContent(next);
      setError("");
    } catch (e) {
      if (turn !== latest.current) return;
      if (e instanceof ApiError && e.status === 401) {
        const here = pathname + (query && `?${query}`);
        router.replace(`/login?redirectTo=${encodeURIComponent(here)}`);
      } else setError(errorText(e));
    }
  }, [render, query, pathname, router]);

  useEffect(() => {
    setNotice("");
    void load();
    return registerPage({ reload: load, go: (url) => router.push(url) });
  }, [load, router]);

  if (error) {
    return (
      <div className="m-4 space-y-3 rounded-2xl bg-white p-6 text-center" role="alert">
        <p className="text-thread-700">{error}</p>
        <button type="button" className="btn-secondary" onClick={() => void load()}>
          Try again
        </button>
      </div>
    );
  }
  return content ?? <Loading />;
}
