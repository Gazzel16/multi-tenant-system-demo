import { createHash } from "node:crypto";
import type { Response } from "express";
import {
  create_session_token,
  random_oauth_value,
  set_oauth_cookies,
  set_session_cookie,
  type AuthUser,
} from "@/server/auth/session-cookie";
import { authRepository } from "@/server/repositories/auth_repository";
import { UserError } from "@/server/services/users_service";

type GetProfileByEmail = (
  email: string,
) => Promise<{ id: string; name: string; email: string | null } | null>;

function google_credentials() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (
    !clientId ||
    !clientSecret ||
    clientId.startsWith("replace-with-") ||
    clientSecret.startsWith("replace-with-")
  ) {
    throw new UserError(
      "google_start_failed",
      "Unable to start Google sign-in. Please try again.",
    );
  }
  return { clientId, clientSecret };
}

export function create_google_service(
  get_user_by_email: GetProfileByEmail = (email) =>
    authRepository.get_user_profile_by_email(email),
) {
  return {
    async start_google_login(res: Response, origin: string) {
      try {
        const { clientId } = google_credentials();
        const state = random_oauth_value();
        const verifier = random_oauth_value();
        const challenge = createHash("sha256")
          .update(verifier)
          .digest("base64url");
        set_oauth_cookies(res, state, verifier);
        const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
        url.searchParams.set("client_id", clientId);
        url.searchParams.set(
          "redirect_uri",
          `${origin}/api/auth/google/callback`,
        );
        url.searchParams.set("response_type", "code");
        url.searchParams.set("scope", "openid email profile");
        url.searchParams.set("state", state);
        url.searchParams.set("code_challenge", challenge);
        url.searchParams.set("code_challenge_method", "S256");
        url.searchParams.set("prompt", "select_account");
        return { url: url.toString() };
      } catch (error) {
        if (error instanceof UserError) throw error;
        throw new UserError(
          "google_start_failed",
          "Unable to start Google sign-in. Please try again.",
        );
      }
    },
    async finish_google_login(
      res: Response,
      origin: string,
      code: string,
      verifier: string,
    ) {
      const { clientId, clientSecret } = google_credentials();
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: `${origin}/api/auth/google/callback`,
          grant_type: "authorization_code",
          code_verifier: verifier,
        }),
      });
      if (!tokenResponse.ok) {
        throw new UserError(
          "google_exchange_failed",
          "Google sign-in did not complete.",
        );
      }
      const tokens = (await tokenResponse.json()) as {
        access_token?: string;
      };
      if (!tokens.access_token) {
        throw new UserError(
          "google_exchange_failed",
          "Google sign-in did not complete.",
        );
      }
      const profileResponse = await fetch(
        "https://openidconnect.googleapis.com/userinfo",
        { headers: { Authorization: `Bearer ${tokens.access_token}` } },
      );
      if (!profileResponse.ok) {
        throw new UserError(
          "google_exchange_failed",
          "Google sign-in did not complete.",
        );
      }
      const identity = (await profileResponse.json()) as {
        email?: string;
        email_verified?: boolean;
      };
      const email = identity.email?.trim().toLowerCase();
      if (!email || identity.email_verified === false) {
        throw new UserError(
          "google_exchange_failed",
          "Google sign-in did not complete.",
        );
      }
      const profile = await get_user_by_email(email);
      if (!profile) {
        throw new UserError(
          "account_not_provisioned",
          "Your account has not been provisioned. Contact your administrator.",
        );
      }
      const user: AuthUser = { id: profile.id, email: profile.email };
      set_session_cookie(res, create_session_token(user));
      return profile;
    },
  };
}
