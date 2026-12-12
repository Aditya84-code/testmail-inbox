import { connection, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/lib/auth/server";
import { getAppEnv } from "@/lib/env";

export type SessionUser = {
  id: string;
  email: string;
  name: string | null;
};

/** Throw from a handler to send `{ error }` with this status. */
export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export function jsonError(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * The signed-in user, or a 401/403 Response.
 * - No session: 401.
 * - Email is not ALLOWED_EMAIL (case-insensitive): the session is signed out, then 403.
 * - ALLOWED_EMAIL unset: any signed-in user in development, refused (403) in production.
 */
export async function requireUser(): Promise<SessionUser | Response> {
  let session: Awaited<ReturnType<typeof auth.getSession>>["data"];
  try {
    ({ data: session } = await auth.getSession());
  } catch {
    return jsonError(401, "Unauthorized");
  }
  const user = session?.user;
  if (!user?.email) return jsonError(401, "Unauthorized");

  const env = getAppEnv();
  const allowed = env.ALLOWED_EMAIL;
  if (!allowed) {
    if (env.NODE_ENV === "production") {
      return jsonError(403, "Access is not configured: set ALLOWED_EMAIL.");
    }
  } else if (user.email.trim().toLowerCase() !== allowed) {
    try {
      await auth.signOut();
    } catch {
      // Best effort: the 403 below still refuses the request.
    }
    return jsonError(403, "This account is not allowed to use this inbox.");
  }

  return { id: user.id, email: user.email, name: user.name ?? null };
}

type RouteCtx<P> = { params: Promise<P> };

/**
 * Wrap a route handler: opts out of prerendering, requires an allowed user,
 * and turns thrown errors into `{ error }` JSON (HttpError status, ZodError 400, else 500).
 */
export function withUser<P = Record<string, never>>(
  handler: (req: NextRequest, ctx: RouteCtx<P> & { user: SessionUser }) => Promise<Response>,
): (req: NextRequest, ctx: RouteCtx<P>) => Promise<Response> {
  return async (req, ctx) => {
    await connection(); // per-request: never prerender
    try {
      const user = await requireUser();
      if (user instanceof Response) return user;
      return await handler(req, { params: ctx.params, user });
    } catch (e) {
      if (e instanceof HttpError) return jsonError(e.status, e.message);
      if (e instanceof ZodError) {
        const msg = e.issues.map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message)).join("; ");
        return jsonError(400, `Invalid request: ${msg}`);
      }
      console.error(`[api] ${req.method} ${req.nextUrl.pathname} failed`, e);
      return jsonError(500, "Internal server error");
    }
  };
}
