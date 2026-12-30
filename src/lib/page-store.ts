"use client";

import type { FormEvent } from "react";

/** The page on screen registers itself here so forms can reload its data and report problems. */
interface PageHandle {
  reload: () => Promise<void>;
  go: (url: string) => void;
}

let page: PageHandle | null = null;
let notice = "";
let busy = false;
const listeners = new Set<() => void>();

export function registerPage(handle: PageHandle) {
  page = handle;
  return () => {
    if (page === handle) page = null;
  };
}

export const reloadPage = async () => page?.reload();

export const getNotice = () => notice;

export function setNotice(message: string) {
  notice = message;
  listeners.forEach((l) => l());
}

export function onNotice(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function errorText(e: unknown): string {
  const message = e instanceof Error ? e.message : "";
  if (!message) return "Something went wrong. Please try again.";
  return /fetch|network|load failed/i.test(message) ? "No internet connection. Check it and try again." : message;
}

/**
 * onSubmit handler for a form: runs the action, then shows fresh data.
 * An action may return a URL to go to. If it throws, the message is shown and what was typed is kept.
 */
export function submit(action: (data: FormData) => Promise<string | void>) {
  return async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const form = event.currentTarget;
    setNotice("");
    try {
      const url = await action(new FormData(form));
      if (url && url !== window.location.pathname + window.location.search) page?.go(url);
      else {
        await reloadPage();
        form.reset();
      }
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      busy = false;
    }
  };
}
