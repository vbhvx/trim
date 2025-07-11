"use client";

import React from "react";
import { AuthProvider, useAuth } from "@/components/auth/AuthContext";
import { AppShell } from "./AppShell";

function Gate({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading || !user) return <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">Loading...</div>;
  return <AppShell>{children}</AppShell>;
}

/** Client frame for every signed-in page: auth state, sidebar and top bar. The server layout has already checked the session. */
export function AppFrame({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <Gate>{children}</Gate>
    </AuthProvider>
  );
}
