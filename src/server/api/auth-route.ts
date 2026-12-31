import "server-only";
import type { NextRequest } from "next/server";
import type { AuthData } from "@/lib/api/v1-types";
import type { AuthFailure } from "../auth/routes";
import { issueSessionToken } from "../auth/session";
import { meFor } from "./me";
import { fail, handler, jsonBody, ok } from "./v1";

/** Mobile auth route: errors in the `{ error: { code, message } }` shape. */
export const authRoute = (fn: (req: NextRequest, body: unknown) => Promise<Response | AuthFailure>) =>
  handler(async (req) => {
    const out = await fn(req, await jsonBody(req));
    return out instanceof Response ? out : fail(out.status, out.code, out.message, out.extra, out.headers);
  });

/** Signed in: a new bearer token for the app's secure storage. */
export const tokenFor = async (userId: string) => ok<AuthData>({ token: await issueSessionToken(userId), user: await meFor(userId) });
