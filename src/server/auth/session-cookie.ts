import {
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import type { Request, Response } from "express";

export const SESSION_COOKIE = "app_session";
export const OAUTH_STATE_COOKIE = "oauth_state";
export const OAUTH_VERIFIER_COOKIE = "oauth_verifier";

const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 7;

export type AuthUser = {
  id: string;
  email: string | null;
};

type SessionPayload = {
  sub: string;
  email: string | null;
  exp: number;
};

function session_secret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32 || secret.startsWith("replace-with-")) {
    throw new Error("Missing environment variable: SESSION_SECRET");
  }
  return secret;
}

function cookie_base() {
  return {
    httpOnly: true as const,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };
}

function sign(body: string) {
  return createHmac("sha256", session_secret()).update(body).digest("base64url");
}

export function create_session_token(
  user: AuthUser,
  maxAgeSec = SESSION_MAX_AGE_SEC,
): string {
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    exp: Math.floor(Date.now() / 1000) + maxAgeSec,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function verify_session_token(token: string): AuthUser {
  const [body, signature] = token.split(".");
  if (!body || !signature) throw new Error("invalid_session");
  const expected = sign(body);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    throw new Error("invalid_session");
  }
  let payload: SessionPayload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
  } catch {
    throw new Error("invalid_session");
  }
  if (
    typeof payload.sub !== "string" ||
    !payload.sub ||
    typeof payload.exp !== "number" ||
    payload.exp < Math.floor(Date.now() / 1000)
  ) {
    throw new Error("invalid_session");
  }
  return {
    id: payload.sub,
    email: typeof payload.email === "string" ? payload.email : null,
  };
}

export function set_session_cookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    ...cookie_base(),
    maxAge: SESSION_MAX_AGE_SEC * 1000,
  });
}

export function clear_session_cookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, cookie_base());
}

export function read_session_user(req: Request): AuthUser | null {
  const token = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== "string" || !token) return null;
  try {
    return verify_session_token(token);
  } catch {
    return null;
  }
}

export function random_oauth_value() {
  return randomBytes(32).toString("base64url");
}

export function set_oauth_cookies(
  res: Response,
  state: string,
  verifier: string,
) {
  const options = { ...cookie_base(), maxAge: 10 * 60 * 1000 };
  res.cookie(OAUTH_STATE_COOKIE, state, options);
  res.cookie(OAUTH_VERIFIER_COOKIE, verifier, options);
}

export function clear_oauth_cookies(res: Response) {
  res.clearCookie(OAUTH_STATE_COOKIE, cookie_base());
  res.clearCookie(OAUTH_VERIFIER_COOKIE, cookie_base());
}

export function read_oauth_cookies(req: Request) {
  const state = req.cookies?.[OAUTH_STATE_COOKIE];
  const verifier = req.cookies?.[OAUTH_VERIFIER_COOKIE];
  return {
    state: typeof state === "string" ? state : null,
    verifier: typeof verifier === "string" ? verifier : null,
  };
}
