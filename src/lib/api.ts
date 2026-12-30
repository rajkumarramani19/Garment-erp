import type { Api } from "../../worker";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

type Result<K extends keyof Api> = Awaited<ReturnType<Api[K]>>;

/** Calls the server (worker/). The session is an HttpOnly cookie, so pages never see or handle it. */
export async function api<K extends keyof Api>(name: K, input: object = {}): Promise<Result<K>> {
  const response = await fetch(`/api/${name}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(result?.error ?? "Something went wrong. Please try again.", response.status);
  return result as Result<K>;
}

/** A form's text fields as an object. */
export function formFields(data: FormData): Record<string, string> {
  return Object.fromEntries([...data].map(([key, value]) => [key, String(value)]));
}
