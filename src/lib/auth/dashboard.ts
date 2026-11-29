import type { RecordAccess } from "@/lib/auth/access-scope";
import { PAGE_KEYS } from "@/lib/auth/catalog";

export const APP_PATHS = {
  home: "/dashboard",
  products: "/products",
} as const;

/** Post-login home: pure consumers land on the product catalog. */
export function homePathForRoles(globalRoles: string[] | null | undefined) {
  const roles = globalRoles ?? [];
  if (roles.includes("super_admin")) return APP_PATHS.home;
  if (roles.includes("consumer")) return APP_PATHS.products;
  return APP_PATHS.home;
}

/** Catalog-only accounts use a header shell instead of the staff sidebar. */
export function isConsumerShell(access: RecordAccess | null) {
  if (!access || access.superAdmin) return false;
  return (
    access.pages.length > 0 &&
    access.pages.every((page) => page === PAGE_KEYS.products)
  );
}
