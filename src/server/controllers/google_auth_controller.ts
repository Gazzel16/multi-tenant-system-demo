import { getAppOrigin } from "@/server/security/middleware";
import type { RequestHandler } from "express";
import { clearAuthSession } from "@/server/auth/clear-session";
import {
  clear_oauth_cookies,
  read_oauth_cookies,
} from "@/server/auth/session-cookie";
import type { GoogleAuthErrorCode } from "@/lib/auth/google-auth-errors";
import { create_google_service } from "@/server/services/google_auth_service";
import { UserError } from "@/server/services/users_service";
import { respond_auth_error } from "./auth_controller";

function auth_error_from_user_error(error: UserError): GoogleAuthErrorCode {
  if (error.code === "account_not_provisioned") return "account_not_provisioned";
  if (error.code === "google_email_unverified") return "google_email_unverified";
  if (error.code === "google_account_create_failed") return "google_account_create_failed";
  if (error.code === "google_exchange_failed") return "google_exchange_failed";
  return "google_failed";
}

export function create_google_controller(
  service = create_google_service(),
) {
  const start_google_login: RequestHandler = async (_req, res) => {
    try {
      res
        .status(200)
        .json(await service.start_google_login(res, getAppOrigin()));
    } catch (error) {
      respond_auth_error(error, res);
    }
  };
  const finish_google_login: RequestHandler = async (req, res) => {
    const origin = getAppOrigin();
    res.set("Referrer-Policy", "no-referrer");
    const redirect_google_error = (code: GoogleAuthErrorCode) =>
      res.redirect(303, `${origin}/login?auth_error=${code}`);

    if (req.query.error !== undefined) {
      clear_oauth_cookies(res);
      console.error("Google callback returned provider error:", {
        error: req.query.error,
        error_description: req.query.error_description,
      });
      redirect_google_error("google_cancelled");
      return;
    }
    if (
      typeof req.query.code !== "string" ||
      !req.query.code ||
      req.query.code.length > 4096 ||
      typeof req.query.state !== "string" ||
      !req.query.state
    ) {
      clear_oauth_cookies(res);
      console.error("Google callback missing code or state.");
      redirect_google_error("google_failed");
      return;
    }
    const stored = read_oauth_cookies(req);
    clear_oauth_cookies(res);
    if (
      !stored.state ||
      !stored.verifier ||
      stored.state !== req.query.state
    ) {
      console.error("Google callback OAuth cookie/state mismatch:", {
        hasStateCookie: Boolean(stored.state),
        hasVerifierCookie: Boolean(stored.verifier),
        stateMatches: stored.state === req.query.state,
      });
      redirect_google_error("google_session_expired");
      return;
    }
    try {
      const result = await service.finish_google_login(
        res,
        origin,
        req.query.code,
        stored.verifier,
      );
      res.redirect(303, `${origin}${result.redirectPath}`);
    } catch (error) {
      clearAuthSession(res);
      if (error instanceof UserError) {
        const code = auth_error_from_user_error(error);
        console.error("Google sign-in failed:", {
          code,
          message: error.message,
        });
        redirect_google_error(code);
        return;
      }
      console.error("Google sign-in failed with unexpected error:", error);
      redirect_google_error("google_failed");
    }
  };
  return { start_google_login, finish_google_login };
}

const handlers = create_google_controller();
export const start_google_login = handlers.start_google_login;
export const finish_google_login = handlers.finish_google_login;
