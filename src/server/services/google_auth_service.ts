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
import { homePathForRoles } from "@/lib/auth/dashboard";
import { google_auth_error_message } from "@/lib/auth/google-auth-errors";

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

function display_name(identity: {
  email: string;
  name?: string;
  given_name?: string;
  family_name?: string;
}) {
  const full = identity.name?.trim();
  if (full) return full.slice(0, 250);
  const parts = [identity.given_name, identity.family_name]
    .map((part) => part?.trim())
    .filter(Boolean);
  if (parts.length) return parts.join(" ").slice(0, 250);
  return identity.email.split("@")[0].slice(0, 250) || "Consumer";
}

async function read_google_error_body(response: globalThis.Response) {
  try {
    const text = await response.text();
    return text.slice(0, 500);
  } catch {
    return null;
  }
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
        console.error("Google sign-in start failed:", error);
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
      const redirectUri = `${origin}/api/auth/google/callback`;
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
          code_verifier: verifier,
        }),
      });
      if (!tokenResponse.ok) {
        const body = await read_google_error_body(tokenResponse);
        console.error("Google token exchange failed:", {
          status: tokenResponse.status,
          redirectUri,
          body,
        });
        throw new UserError(
          "google_exchange_failed",
          google_auth_error_message("google_exchange_failed")!,
        );
      }
      const tokens = (await tokenResponse.json()) as {
        access_token?: string;
      };
      if (!tokens.access_token) {
        console.error("Google token response missing access_token.");
        throw new UserError(
          "google_exchange_failed",
          google_auth_error_message("google_exchange_failed")!,
        );
      }
      const profileResponse = await fetch(
        "https://openidconnect.googleapis.com/v1/userinfo",
        { headers: { Authorization: `Bearer ${tokens.access_token}` } },
      );
      if (!profileResponse.ok) {
        const body = await read_google_error_body(profileResponse);
        console.error("Google userinfo failed:", {
          status: profileResponse.status,
          body,
        });
        throw new UserError(
          "google_exchange_failed",
          google_auth_error_message("google_exchange_failed")!,
        );
      }
      const identity = (await profileResponse.json()) as {
        email?: string;
        email_verified?: boolean;
        name?: string;
        given_name?: string;
        family_name?: string;
      };
      const email = identity.email?.trim().toLowerCase();
      if (!email) {
        console.error("Google userinfo missing email.");
        throw new UserError(
          "google_exchange_failed",
          google_auth_error_message("google_exchange_failed")!,
        );
      }
      if (identity.email_verified === false) {
        console.error("Google email is unverified:", email);
        throw new UserError(
          "google_email_unverified",
          google_auth_error_message("google_email_unverified")!,
        );
      }
      let profile = await get_user_by_email(email);
      if (!profile) {
        try {
          await authRepository.ensure_consumer_role();
          profile = await authRepository.create_consumer_user({
            name: display_name({ ...identity, email }),
            email,
          });
        } catch (error) {
          console.error("Google consumer account create failed:", error);
          throw new UserError(
            "google_account_create_failed",
            google_auth_error_message("google_account_create_failed")!,
          );
        }
      }
      const user: AuthUser = { id: profile.id, email: profile.email };
      set_session_cookie(res, create_session_token(user));
      const roles = await authRepository.list_user_global_role(profile.id);
      return {
        profile,
        redirectPath: homePathForRoles(roles.map(({ role }) => role.slug)),
      };
    },
  };
}
