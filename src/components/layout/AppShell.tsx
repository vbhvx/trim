"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/auth/AuthContext";
import { api } from "@/lib/api/client";
import {
  LayoutDashboard,
  Package,
  Zap,
  Receipt,
  Lightbulb,
  Upload,
  Plug,
  Store,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Bell,
  MessageSquare,
  UserCircle,
  CreditCard,
  ShieldCheck,
  LifeBuoy,
  MailWarning,
  TrendingDown,
  Building2,
  Shield,
  ChevronDown,
} from "lucide-react";

export const ROLES = [
  { id: "ORGANIZATION_OWNER", label: "Organization Owner", desc: "Full permissions" },
  { id: "ADMIN", label: "Admin", desc: "Configuration & imports" },
  { id: "FINANCE_MANAGER", label: "Finance Manager", desc: "Invoices & savings verification" },
  { id: "ENGINEERING_MANAGER", label: "Engineering Manager", desc: "AI spend & technical review" },
  { id: "IT_ADMIN", label: "IT / SaaS Administrator", desc: "Licenses & inventory" },
  { id: "ANALYST_VIEWER", label: "Analyst / Viewer", desc: "Read-only access" },
];

type NavItem = { name: string; href: string; icon: React.ElementType; badge?: number };

/** Sidebar, top bar (workspace and role switchers) and the verify-email banner around every signed-in page. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, workspace, workspaces, logout, switchRole, switchWorkspace } = useAuth();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);
  const [wsOpen, setWsOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [resent, setResent] = useState<"idle" | "sent" | "failed">("idle");

  useEffect(() => {
    if (!user) return;
    api<{ unread: number }>("/api/v1/notifications").then((d) => setUnread(d.unread)).catch(() => undefined);
  }, [user, pathname]);

  const resendVerification = async () => {
    try {
      await api("/api/v1/auth/resend-verification", { body: {} });
      setResent("sent");
    } catch {
      setResent("failed");
    }
  };

  const chooseRole = async (role: string) => {
    setRoleOpen(false);
    await switchRole(role).catch(() => undefined);
    // Reload so every view re-fetches with the new permissions.
    window.location.reload();
  };

  const renderNav = (items: NavItem[]) =>
    items.map((item) => {
      const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
      const Icon = item.icon;
      return (
        <Link
          key={item.name}
          href={item.href}
          onClick={() => setMobileMenuOpen(false)}
          className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
            isActive ? "bg-blue-600 text-white shadow-sm" : "text-slate-300 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          <Icon className={`w-4 h-4 ${isActive ? "text-white" : "text-slate-400"}`} />
          <span className="flex-1">{item.name}</span>
          {item.badge ? <span className="rounded-full bg-rose-500 px-1.5 text-[10px] font-semibold text-white">{item.badge}</span> : null}
        </Link>
      );
    });

  const navigation: NavItem[] = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Subscriptions", href: "/subscriptions", icon: Package },
    { name: "AI Spend", href: "/ai-spend", icon: Zap },
    { name: "Invoices & Recon", href: "/invoices", icon: Receipt },
    { name: "Recommendations", href: "/recommendations", icon: Lightbulb },
    { name: "CSV Imports", href: "/imports", icon: Upload },
    { name: "Integrations", href: "/integrations", icon: Plug },
    { name: "Vendors", href: "/vendors", icon: Store },
    { name: "Analytics", href: "/analytics", icon: BarChart3 },
  ];

  const accountNavigation: NavItem[] = [
    { name: "Notifications", href: "/notifications", icon: Bell, badge: unread },
    { name: "Messages", href: "/messages", icon: MessageSquare },
    { name: "Profile", href: "/profile", icon: UserCircle },
    { name: "Settings", href: "/settings", icon: Settings },
    { name: "Billing", href: "/billing", icon: CreditCard },
    { name: "Security", href: "/security", icon: ShieldCheck },
    { name: "Help & Support", href: "/help", icon: LifeBuoy },
  ];

  const currentRole = ROLES.find((r) => r.id === workspace?.role) ?? ROLES[0];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      <div className="lg:hidden bg-slate-900 text-white px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-sm"><TrendingDown className="w-4 h-4 stroke-[2.5]" /></div>
          <span className="font-semibold text-lg tracking-tight">Trim</span>
        </div>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Menu" className="p-1.5 rounded-md hover:bg-slate-800 text-slate-300">
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      <div className={`${mobileMenuOpen ? "block" : "hidden"} lg:flex lg:w-64 bg-slate-900 text-slate-200 flex-shrink-0 flex-col justify-between border-r border-slate-800 z-30 lg:min-h-screen`}>
        <div>
          <div className="hidden lg:flex items-center space-x-3 px-6 py-6 border-b border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20"><TrendingDown className="w-5 h-5 stroke-[2.5]" /></div>
            <div>
              <div className="font-bold text-lg text-white tracking-tight">Trim</div>
              <p className="text-xs text-slate-400">Spend Intelligence</p>
            </div>
          </div>
          <nav className="p-3 space-y-1" aria-label="Main">{renderNav(navigation)}</nav>
          <nav className="px-3 pb-3 space-y-1 border-t border-slate-800 pt-3" aria-label="Account">{renderNav(accountNavigation)}</nav>
        </div>

        <div className="p-4 border-t border-slate-800 space-y-3">
          {user?.isDemo && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-2.5 text-xs text-amber-300">Demo workspace: sample data, limits waived.</div>
          )}
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.name || "User"}</p>
              <p className="text-xs text-slate-400 truncate">{user?.email}</p>
            </div>
            <button onClick={() => logout()} title="Log out" aria-label="Log out" className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-md transition-colors">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex flex-wrap items-center justify-end gap-3 border-b border-slate-200 bg-white px-6 py-2.5">
          <div className="relative">
            <button type="button" onClick={() => setWsOpen(!wsOpen)} disabled={workspaces.length < 2} aria-label="Workspace" className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:cursor-default">
              <Building2 className="w-3.5 h-3.5 text-slate-500" />
              <span>{workspace?.name ?? "Workspace"}</span>
              {workspaces.length > 1 && <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
            </button>
            {wsOpen && (
              <div className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                {workspaces.map((w) => (
                  <button key={w.id} type="button" onClick={() => switchWorkspace(w.id)} className={`w-full px-3 py-2 text-left text-xs hover:bg-slate-50 ${w.id === workspace?.id ? "font-semibold text-blue-700" : "text-slate-700"}`}>
                    {w.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {user?.isDemo ? (
          <div className="relative">
            <button type="button" onClick={() => setRoleOpen(!roleOpen)} aria-label="Switch role" className="flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-900 hover:bg-indigo-100/80">
              <Shield className="w-3.5 h-3.5 text-indigo-600" />
              <span>Role: {currentRole.label}</span>
              <ChevronDown className="w-3.5 h-3.5 text-indigo-500" />
            </button>
            {roleOpen && (
              <div className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-slate-200 bg-white py-2 shadow-xl">
                <div className="border-b border-slate-100 bg-slate-50/50 px-3 py-2">
                  <p className="text-xs font-semibold text-slate-900">Switch active role</p>
                  <p className="text-[11px] text-slate-500">Test organization-level RBAC boundaries live</p>
                </div>
                <div className="py-1">
                  {ROLES.map((r) => (
                    <button key={r.id} onClick={() => chooseRole(r.id)} className={`flex w-full flex-col px-3 py-2 text-left text-xs hover:bg-slate-50 ${currentRole.id === r.id ? "bg-indigo-50/70 font-semibold text-indigo-900" : "text-slate-700"}`}>
                      <span>{r.label}</span>
                      <span className="text-[10px] font-normal text-slate-400">{r.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          ) : (
            <span className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
              <Shield className="w-3.5 h-3.5 text-slate-500" />
              <span>Role: {currentRole.label}</span>
            </span>
          )}

          <Link href="/billing" className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100">
            {user?.planName ?? "Free"} plan
          </Link>
        </div>

        {user && !user.emailVerifiedAt && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-xs text-amber-900">
            <span className="flex items-center gap-2"><MailWarning className="h-3.5 w-3.5" /> Verify your email to create API keys and turn on emailed codes.</span>
            <button type="button" onClick={resendVerification} disabled={resent === "sent"} className="font-semibold underline disabled:no-underline disabled:opacity-60">
              {resent === "sent" ? "Link sent. Check your inbox." : resent === "failed" ? "Could not send. Try again" : "Resend verification email"}
            </button>
          </div>
        )}

        <main className="p-6 md:p-8 max-w-7xl mx-auto w-full flex-1">{children}</main>
      </div>
    </div>
  );
}
