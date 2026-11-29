import { randomUUID } from "node:crypto";
import { getDatabase, type Database, type DatabaseExecutor } from "@/server/lib/database";

export const authRepository = {
  /** Find the reserved super_admin role by slug and return its ID and scope. Return null when the role has not been created. */
  get_super_admin_role() {
    return getDatabase().roles.findUnique({
      where: { slug: "super_admin" },
      select: { id: true, scope: true },
    });
  },
  /** Ensure the global consumer role exists with the products catalog page and view permission. */
  async ensure_consumer_role(client: DatabaseExecutor = getDatabase()) {
    let role = await client.roles.findUnique({
      where: { slug: "consumer" },
      select: { id: true, scope: true },
    });
    if (role) {
      if (role.scope !== "global") {
        throw new Error("The consumer role must have global scope.");
      }
      await client.roles.updateMany({
        where: { id: role.id, scope: "global" },
        data: { is_system: true, is_default_role: false, name: "Consumer" },
      });
    } else {
      role = await client.roles.create({
        data: {
          name: "Consumer",
          slug: "consumer",
          scope: "global",
          is_system: true,
          is_default_role: false,
        },
        select: { id: true, scope: true },
      });
    }
    await client.role_pages.upsert({
      where: { role_id_page_key: { role_id: role.id, page_key: "products" } },
      create: { role_id: role.id, page_key: "products" },
      update: {},
    });
    await client.role_permissions.upsert({
      where: {
        role_id_permission_key: {
          role_id: role.id,
          permission_key: "products.view",
        },
      },
      create: {
        role_id: role.id,
        permission_key: "products.view",
        access_scope: "all",
      },
      update: { access_scope: "all" },
    });
    return role;
  },
  /** Create a Google-signed-in consumer account and assign the global consumer role. */
  async create_consumer_user(input: { name: string; email: string }) {
    return getDatabase().$transaction(async (tx) => {
      const role = await authRepository.ensure_consumer_role(tx);
      const id = randomUUID();
      const user = await tx.user.create({
        data: {
          id,
          name: input.name,
          email: input.email,
        },
        select: { id: true, name: true, email: true },
      });
      await tx.user_role.create({
        data: { user_id: user.id, role_id: role.id, scope: "global" },
      });
      return user;
    });
  },
  /** Create or normalize the global super_admin role, upsert the user profile and ensure its global assignment in one transaction. Return false if the existing role has an incompatible scope or the guarded role update no longer matches. */
  async seed_super_admin(
    database: Database,
    authId: string,
    fullName: string,
    email: string,
    passwordHash?: string,
  ) {
    return database.$transaction(async (tx) => {
      let role = await tx.roles.findUnique({
        where: { slug: "super_admin" },
        select: { id: true, scope: true },
      });
      if (role) {
        if (role.scope !== "global") return false;
        const changed = await tx.roles.updateMany({
          where: { id: role.id, scope: "global" },
          data: { is_system: true, is_default_role: false },
        });
        if (!changed.count) return false;
      } else {
        role = await tx.roles.create({
          data: {
            name: "Super Admin",
            slug: "super_admin",
            scope: "global",
            is_system: true,
          },
          select: { id: true, scope: true },
        });
      }
      await tx.user.upsert({
        where: { id: authId },
        create: {
          id: authId,
          name: fullName,
          email,
          password_hash: passwordHash,
        },
        // Reruns keep the existing password unless a hash is supplied for a missing one.
        update: {
          name: fullName,
          email,
          ...(passwordHash ? { password_hash: passwordHash } : {}),
        },
      });
      await tx.user_role.upsert({
        where: { user_id_role_id: { user_id: authId, role_id: role.id } },
        create: { user_id: authId, role_id: role.id, scope: "global" },
        update: {},
      });
      return true;
    });
  },
  /** Find the database profile for a session user ID and return its ID, name and email. Return null when the account has no provisioned profile. */
  get_user_profile(userId: string) {
    return getDatabase().user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        user_companies: {
          select: { company: { select: { name: true } } },
          orderBy: { company: { name: "asc" } },
        },
      },
    });
  },
  /** Load credentials for password login by normalized email. */
  get_user_credentials_by_email(email: string) {
    return getDatabase().user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, password_hash: true },
    });
  },
  /** Find a provisioned profile by email for Google sign-in linking. */
  get_user_profile_by_email(email: string) {
    return getDatabase().user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true },
    });
  },
  /** Load the slugs of roles assigned directly to a user with global scope. Authorization uses these assignments to determine global access. */
  list_user_global_role(userId: string) {
    return getDatabase().user_role.findMany({
      where: { user_id: userId, scope: "global" },
      select: { role: { select: { slug: true } } },
    });
  },
  /** Load display names for every role assigned to the user, including company memberships. */
  async list_user_role_names(userId: string) {
    const profile = await getDatabase().user.findUnique({
      where: { id: userId },
      select: {
        user_roles: { select: { role: { select: { name: true, slug: true } } } },
        user_companies: {
          select: {
            roles: { select: { role: { select: { name: true, slug: true } } } },
          },
        },
      },
    });
    const assigned = [
      ...(profile?.user_roles ?? []).map(({ role }) => role),
      ...(profile?.user_companies ?? []).flatMap((membership) =>
        membership.roles.map(({ role }) => role),
      ),
    ];
    const seen = new Set<string>();
    return assigned
      .filter((role) => {
        if (seen.has(role.slug)) return false;
        seen.add(role.slug);
        return true;
      })
      .sort(
        (left, right) =>
          Number(right.slug === "super_admin") -
          Number(left.slug === "super_admin"),
      )
      .map((role) => role.name);
  },
};
