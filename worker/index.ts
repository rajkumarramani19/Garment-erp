import type { D1Database } from "@cloudflare/workers-types";
import { getSession } from "./auth";
import { UserError, type Input } from "./http";
import { officeApi, officeSignInApi } from "./office";
import { staffApi } from "./staff";

export interface Context {
  db: D1Database;
  request: Request;
  /** email of the signed-in office user; empty outside officeApi */
  office: string;
  setCookie: (cookie: string) => void;
}

// Staff calls check the staff session themselves.
const openApi = { ...staffApi, ...officeSignInApi };
export type Api = typeof openApi & typeof officeApi;

type Handler = (ctx: Context, input: Input) => Promise<unknown>;
const find = (api: object, name: string) =>
  Object.hasOwn(api, name) ? (api as Record<string, Handler>)[name] : undefined;

async function handle(request: Request, db: D1Database, headers: Headers): Promise<unknown> {
  const url = new URL(request.url);
  // Only this site's own pages may call the API.
  if (request.method !== "POST" || request.headers.get("origin") !== url.origin) throw new UserError("Not allowed.", 403);

  const name = url.pathname.slice("/api/".length);
  const ctx: Context = { db, request, office: "", setCookie: (c) => headers.append("set-cookie", c) };
  let handler = find(openApi, name);
  if (!handler) {
    handler = find(officeApi, name);
    if (!handler) throw new UserError("Not found.", 404);
    const office = await getSession(db, request, "office");
    if (!office) throw new UserError("Please sign in.", 401);
    ctx.office = office;
  }

  const input: unknown = await request.json().catch(() => null);
  if (typeof input !== "object" || input === null || Array.isArray(input)) throw new UserError("Invalid request.");
  return handler(ctx, input as Input);
}

const worker = {
  /** Runs only for /api/*; every other address is a plain file (wrangler.jsonc). */
  async fetch(request: Request, env: { DB: D1Database }): Promise<Response> {
    const headers = new Headers({ "cache-control": "no-store" });
    try {
      return Response.json((await handle(request, env.DB, headers)) ?? null, { headers });
    } catch (e) {
      if (e instanceof UserError) return Response.json({ error: e.message }, { status: e.status, headers });
      console.error(e);
      return Response.json({ error: "Something went wrong. Please try again." }, { status: 500, headers });
    }
  },
};
export default worker;
