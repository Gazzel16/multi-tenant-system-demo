"use client";

import { useCallback, useState, type ReactNode } from "react";
import Link from "next/link";
import localFont from "next/font/local";
import { Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  AccessProvider,
  useRecordAccess,
} from "@/components/providers/access-provider";
import { ProfileMenu } from "@/components/layout/profile-menu";
import AppSideBar from "./AppSideBar";
import BottomNavigation from "./BottomNavigation";
import type { SideBarAccess } from "./sideBarMenuItems";
import { APP_PATHS, isConsumerShell } from "@/lib/auth/dashboard";
import { PAGE_KEYS } from "@/lib/auth/catalog";

type DashboardLayoutProps = SideBarAccess & { children: ReactNode };

const designer = localFont({
  src: "../../../fonts/Designer.otf",
  display: "swap",
});

function BrandMark({ href = APP_PATHS.home }: { href?: string }) {
  return (
    <Link
      href={href}
      aria-label="System Demo home"
      className="flex min-w-0 items-center rounded-lg outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span
        className={cn(
          designer.className,
          "block truncate text-xl font-bold tracking-tight text-black",
        )}
      >
        System <span className="text-primary">Demo</span>
      </span>
    </Link>
  );
}

function DashboardShell({
  children,
  pages = [PAGE_KEYS.home],
  permissions,
  role,
}: DashboardLayoutProps) {
  const access = useRecordAccess();
  const consumerShell = isConsumerShell(access);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  if (consumerShell) {
    return (
      <div className="flex h-dvh overflow-hidden bg-card">
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-card px-4 sm:px-6">
            <BrandMark href={APP_PATHS.products} />
            <ProfileMenu />
          </header>
          <main
            aria-label="Catalog"
            className="min-h-0 flex-1 overflow-y-auto bg-background p-4 sm:p-6 lg:p-8"
          >
            {children}
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-card">
      <AppSideBar
        pages={pages}
        permissions={permissions}
        role={role}
        open={sidebarOpen}
        onClose={closeSidebar}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 grid h-14 shrink-0 grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 border-b bg-card px-4 lg:hidden">
          <button
            id="sidebar-toggle"
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex size-10 items-center justify-center rounded-lg text-foreground transition hover:bg-accent"
            aria-label="Open menu"
            aria-expanded={sidebarOpen}
            aria-controls="app-sidebar"
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>
          <div className="flex min-w-0 items-center justify-center">
            <BrandMark />
          </div>
        </header>

        <main
          aria-label="Dashboard"
          className="min-h-0 flex-1 overflow-y-auto bg-background p-4 sm:p-6 lg:p-8"
        >
          {children}
        </main>
        <BottomNavigation pages={pages} permissions={permissions} role={role} />
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
  pages = [PAGE_KEYS.home],
  permissions,
  role,
}: DashboardLayoutProps) {
  return (
    <AccessProvider>
      <DashboardShell pages={pages} permissions={permissions} role={role}>
        {children}
      </DashboardShell>
    </AccessProvider>
  );
}
