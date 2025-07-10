"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthContext";
import { DashboardView } from "@/components/DashboardView";

// The console used tabs named after views; they are routes now.
const ROUTES: Record<string, string> = {
  dashboard: "/dashboard",
  subscriptions: "/subscriptions",
  "ai-explorer": "/ai-spend",
  invoices: "/invoices",
  recommendations: "/recommendations",
  ingestion: "/imports",
  integrations: "/integrations",
};

export default function AnalyticsPage() {
  const router = useRouter();
  const { workspace } = useAuth();
  const [summary, setSummary] = useState<any | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/costs/summary");
      const json = await res.json();
      if (json.success) setSummary(json.data);
    } catch {
      /* the view shows its loading state until data arrives */
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <DashboardView
      summary={summary}
      onRefresh={load}
      onNavigate={(tab) => router.push(ROUTES[tab] ?? "/dashboard")}
      userRole={workspace?.role ?? "ANALYST_VIEWER"}
    />
  );
}
