"use client";

import { useEffect, useRef, useState } from "react";
import { LogOut, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type SessionUser = {
  name: string | null;
  email: string | null;
};

export function ProfileMenu() {
  const signingOut = useRef(false);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/session", {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as {
          user?: { name?: unknown; email?: unknown };
        };
        if (controller.signal.aborted) return;
        setUser({
          name:
            typeof data.user?.name === "string"
              ? data.user.name.trim() || null
              : null,
          email:
            typeof data.user?.email === "string"
              ? data.user.email.trim() || null
              : null,
        });
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  async function signOut() {
    if (signingOut.current) return;
    signingOut.current = true;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) throw new Error("Unable to sign out. Please try again.");
      window.location.replace("/login");
    } catch {
      setError("Unable to sign out. Please try again.");
      signingOut.current = false;
      setLoading(false);
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-full border border-border bg-background text-foreground transition hover:bg-accent"
          aria-label="Open profile menu"
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          <UserRound className="size-5" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 space-y-3 p-3">
        {(user?.name || user?.email) && (
          <div aria-label="Signed-in user" className="min-w-0 px-1">
            {user.name && (
              <p title={user.name} className="truncate text-sm font-medium">
                {user.name}
              </p>
            )}
            {user.email && (
              <p
                title={user.email}
                className="truncate text-xs text-muted-foreground"
              >
                {user.email}
              </p>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="px-1 text-sm text-destructive">
            {error}
          </p>
        )}
        <Button
          type="button"
          className="w-full justify-center border border-gray-300 bg-white font-medium text-gray-700 hover:bg-red-700 hover:text-white"
          onClick={signOut}
          disabled={loading}
          aria-busy={loading}
        >
          <LogOut className="size-4" aria-hidden="true" />
          {loading ? "Signing out…" : "Sign out"}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
