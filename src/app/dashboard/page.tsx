"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { homePathForRoles } from "@/lib/auth/dashboard";

export default function DashboardPage() {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    async function redirectConsumers() {
      try {
        const response = await fetch("/api/auth/session", { credentials: "include" });
        if (!response.ok || cancelled) return;
        const data = await response.json() as { global_roles?: string[] };
        const path = homePathForRoles(data.global_roles);
        if (path !== "/dashboard") router.replace(path);
      } catch {
        /* Stay on the staff dashboard if session lookup fails. */
      }
    }
    void redirectConsumers();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return null;
}
