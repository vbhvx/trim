"use client";

import { useAuth } from "@/components/auth/AuthContext";
import { IngestionView } from "@/components/IngestionView";

export default function ImportsPage() {
  const { workspace } = useAuth();
  return <IngestionView userRole={workspace?.role ?? "ANALYST_VIEWER"} onRefreshData={() => undefined} />;
}
