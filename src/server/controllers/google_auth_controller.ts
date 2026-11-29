import { getAppOrigin } from "@/server/security/middleware";
import type { RequestHandler } from "express";
import { clearAuthSession } from "@/server/auth/clear-session";
import {
  clear_oauth_cookies,
  read_oauth_cookies,
} from "@/server/auth/session-cookie";
import { create_google_service } from "@/server/services/google_auth_service";
import { UserError } from "@/server/services/users_service";
import { respond_auth_error } from "./auth_controller";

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
    const redirect_google_error = (code: string) =>
      res.redirect(303, `${origin}/login?auth_error=${code}`);
    if (
      req.query.error !== undefined ||
      typeof req.query.code !== "string" ||
      !req.query.code ||
      req.query.code.length > 4096 ||
      typeof req.query.state !== "string" ||
      !req.query.state
    ) {
      clear_oauth_cookies(res);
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
      redirect_google_error("google_failed");
      return;
    }
    try {
      await service.finish_google_login(
        res,
        origin,
        req.query.code,
        stored.verifier,
      );
      res.redirect(303, `${origin}/dashboard`);
    } catch (error) {
      clearAuthSession(res);
      redirect_google_error(
        error instanceof UserError && error.code === "account_not_provisioned"
          ? "account_not_provisioned"
          : "google_failed",
      );
    }
  };
  return { start_google_login, finish_google_login };
}

const handlers = create_google_controller();
export const start_google_login = handlers.start_google_login;
export const finish_google_login = handlers.finish_google_login;
