"use client";

import { useSyncExternalStore } from "react";

/**
 * A small settings object remembered in this browser. It moves to the database
 * when the app goes online; `use`, `get` and `save` are all the pages rely on.
 */
export function createDeviceStore<T extends object>(key: string, defaults: T, valid: (value: T) => boolean = () => true) {
  const listeners = new Set<() => void>();
  let current: T | null = null;

  function get(): T {
    if (current) return current;
    current = defaults;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      if (saved && typeof saved === "object") {
        const known = defaults as Record<string, unknown>;
        const entries = Object.entries(saved).filter(([k, v]) => k in known && typeof v === typeof known[k] && v !== null);
        const merged = { ...defaults, ...Object.fromEntries(entries) };
        if (valid(merged)) current = merged;
      }
    } catch {
      // storage blocked or damaged: use the defaults
    }
    return current;
  }

  /** Applies at once. Returns false when this browser will not remember it. */
  function save(change: Partial<T>): boolean {
    current = { ...get(), ...change };
    listeners.forEach((l) => l());
    try {
      localStorage.setItem(key, JSON.stringify(current));
      return true;
    } catch {
      return false;
    }
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }

  return { get, save, use: () => useSyncExternalStore(subscribe, get, () => defaults) };
}
