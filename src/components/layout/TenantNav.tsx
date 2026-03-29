"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Home,
  DollarSign,
  Wrench,
  FileText,
  MessageSquare,
  Bell,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const navItems = [
  { href: "/tenant/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tenant/tenancy", label: "My Tenancy", icon: Home },
  { href: "/tenant/rent", label: "Rent", icon: DollarSign },
  { href: "/tenant/maintenance", label: "Maintenance", icon: Wrench },
  { href: "/tenant/documents", label: "Documents", icon: FileText },
  { href: "/tenant/messages", label: "Messages", icon: MessageSquare, badgeKey: "messages" as const },
  { href: "/tenant/notifications", label: "Notifications", icon: Bell, badgeKey: "notifications" as const },
];

interface TenantNavProps {
  userName: string;
  unreadMessages?: number;
  unreadNotifications?: number;
}

export function TenantNav({ userName, unreadMessages = 0, unreadNotifications = 0 }: TenantNavProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const badgeCounts: Record<string, number> = {
    messages: unreadMessages,
    notifications: unreadNotifications,
  };

  const NavLinks = () => (
    <ul className="space-y-1">
      {navItems.map(({ href, label, icon: Icon, badgeKey }) => {
        const count = badgeKey ? (badgeCounts[badgeKey] ?? 0) : 0;
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                pathname.startsWith(href)
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1">{label}</span>
              {count > 0 && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
                  {count > 99 ? "99+" : count}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      {/* ── Desktop sidebar ───────────────────────────────────────────────── */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r bg-background">
        <div className="flex h-14 items-center border-b px-4">
          <span className="font-semibold text-sm">My Tenancy</span>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <NavLinks />
        </nav>
        <div className="border-t p-3">
          <div className="mb-2 px-3 py-1 text-xs text-muted-foreground truncate">
            {userName}
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-3 text-muted-foreground"
            onClick={() => signOut({ callbackUrl: "/login" })}
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </div>
      </aside>

      {/* ── Mobile top bar ────────────────────────────────────────────────── */}
      <header className="md:hidden fixed top-0 inset-x-0 z-30 flex h-14 items-center justify-between border-b bg-background px-4">
        <span className="font-semibold text-sm">My Tenancy</span>
        <button
          onClick={() => setMobileOpen((o) => !o)}
          aria-label="Toggle menu"
          className="p-1"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* ── Mobile drawer ─────────────────────────────────────────────────── */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-20 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-30 flex w-64 flex-col bg-background border-r">
            <div className="flex h-14 items-center border-b px-4">
              <span className="font-semibold text-sm">My Tenancy</span>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4">
              <NavLinks />
            </nav>
            <div className="border-t p-3">
              <div className="mb-2 px-3 py-1 text-xs text-muted-foreground truncate">
                {userName}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-3 text-muted-foreground"
                onClick={() => signOut({ callbackUrl: "/login" })}
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </Button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
