"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api/client";

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  isDemo: boolean;
  onboardedAt?: string | null;
  onboardingStep: number;
  emailVerifiedAt?: string | null;
  plan: string;
  planName: string;
  theme: string;
  locale: string;
  timezone: string;
  company?: string | null;
  jobTitle?: string | null;
  spendFocus: "SAAS" | "AI" | "BOTH";
  notifyRecommendations: boolean;
  notifyInvoices: boolean;
  notifyWeeklyDigest: boolean;
  passwordSet?: boolean;
  totpEnabledAt?: string | null;
  emailOtpEnabled?: boolean;
}

export interface Workspace {
  id: string;
  name: string;
  defaultCurrency?: string;
  region?: string | null;
  role: string;
}

export interface ProfileUpdate {
  name?: string;
  company?: string;
  jobTitle?: string;
  spendFocus?: "SAAS" | "AI" | "BOTH";
  theme?: "system" | "light" | "dark";
  locale?: string;
  timezone?: string;
  notifyRecommendations?: boolean;
  notifyInvoices?: boolean;
  notifyWeeklyDigest?: boolean;
  onboardingStep?: number;
  onboarded?: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  /** The workspace (organization) the session is acting in, with the user's role there. */
  workspace: Workspace | null;
  workspaces: Workspace[];
  isLoading: boolean;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  updateProfile: (update: ProfileUpdate) => Promise<void>;
  switchRole: (role: string) => Promise<void>;
  switchWorkspace: (organizationId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: UserProfile; currentOrganization: Workspace | null; availableOrganizations: Workspace[] }>("/api/v1/auth/me");
      setUser(data.user);
      setWorkspace(data.currentOrganization);
      setWorkspaces(data.availableOrganizations);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const updateProfile = async (update: ProfileUpdate) => {
    const data = await api<{ user: Partial<UserProfile> }>("/api/v1/auth/me", { method: "PATCH", body: update });
    setUser((prev) => (prev ? { ...prev, ...data.user } : prev));
  };

  const logout = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    setUser(null);
    window.location.assign("/login");
  };

  const switchRole = async (role: string) => {
    await api("/api/v1/auth/switch-role", { body: { role } });
    await refresh();
  };

  const switchWorkspace = async (organizationId: string) => {
    await api("/api/v1/auth/switch-organization", { body: { organizationId } });
    // A full navigation so every page reloads its data for the new workspace.
    window.location.assign("/dashboard");
  };

  return (
    <AuthContext.Provider value={{ user, workspace, workspaces, isLoading, logout, refresh, updateProfile, switchRole, switchWorkspace }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
