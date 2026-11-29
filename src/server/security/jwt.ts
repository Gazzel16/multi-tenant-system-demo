import type { Request } from "express";
import {
  read_session_user,
  type AuthUser,
} from "@/server/auth/session-cookie";
import { UserError } from "@/server/services/users_service";

/** Verify the signed session cookie and return the authenticated identity. */
export function verifyUserToken(req: Request): AuthUser {
  const user = read_session_user(req);
  if (!user) throw new UserError("invalid_session", "Sign in to continue.");
  return user;
}
