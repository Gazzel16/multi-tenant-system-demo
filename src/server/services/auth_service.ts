import type { Request, Response } from "express";
import type { AuthUser } from "@/server/auth/session-cookie";
import {
  clear_session_cookie,
  create_session_token,
  set_session_cookie,
} from "@/server/auth/session-cookie";
import { verify_password } from "@/server/auth/password";
import { authRepository } from "@/server/repositories/auth_repository";
import { UserError } from "@/server/services/users_service";
import { verifyUserToken } from "@/server/security/jwt";
import { get_record_access } from "@/server/auth/record-access";

type Profile = Awaited<ReturnType<typeof authRepository.get_user_profile>>;

export const authService = {
  async get_user_session(user: AuthUser, suppliedProfile?: Profile) {
    const [roles, profile, roleNames] = await Promise.all([
      authRepository.list_user_global_role(user.id),
      suppliedProfile ?? authRepository.get_user_profile(user.id),
      authRepository.list_user_role_names(user.id),
    ]);
    const access = await get_record_access(user.id);
    const companies = (profile?.user_companies ?? [])
      .map((membership) => membership.company.name.trim())
      .filter(Boolean);
    return {
      user: {
        id: user.id,
        email: user.email ?? profile?.email ?? null,
        name: profile?.name ?? null,
        company: companies.length ? companies.join(" · ") : null,
      },
      global_roles: roles.map(({ role }) => role.slug),
      roles: roleNames,
      access,
    };
  },
  async login_user(
    res: Response,
    input: { email: string; password: string },
  ) {
    const account = await authRepository.get_user_credentials_by_email(
      input.email.trim().toLowerCase(),
    );
    if (!account?.password_hash) {
      throw new UserError("invalid_credentials", "Invalid email or password.");
    }
    const valid = await verify_password(input.password, account.password_hash);
    if (!valid) {
      throw new UserError("invalid_credentials", "Invalid email or password.");
    }
    const user: AuthUser = { id: account.id, email: account.email };
    set_session_cookie(res, create_session_token(user));
    return {
      user: { id: account.id, email: account.email, name: account.name },
      message: "Signed in.",
    };
  },
  async logout_user(res: Response) {
    clear_session_cookie(res);
    return { message: "Signed out." };
  },
  async require_user_access(req: Request) {
    const user = verifyUserToken(req);
    const profile = await authRepository.get_user_profile(user.id);
    if (!profile) {
      throw new UserError(
        "account_not_provisioned",
        "Your account has not been provisioned. Contact your administrator.",
      );
    }
    return { user, profile };
  },
  async require_super_admin(userId: string) {
    const roles = await authRepository.list_user_global_role(userId);
    if (!roles.some(({ role }) => role.slug === "super_admin")) {
      throw new UserError(
        "super_admin_required",
        "Super-admin access is required.",
      );
    }
  },
};
