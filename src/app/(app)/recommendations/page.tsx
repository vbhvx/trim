"use client";

import { useAuth } from "@/components/auth/AuthContext";
import { RecommendationsView } from "@/components/RecommendationsView";

export default function RecommendationsPage() {
  const { workspace } = useAuth();
  return <RecommendationsView userRole={workspace?.role ?? "ANALYST_VIEWER"} onRefreshSummary={() => undefined} />;
}
