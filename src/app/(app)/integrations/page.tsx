"use client";

import { useAuth } from "@/components/auth/AuthContext";
import { IntegrationsView } from "@/components/IntegrationsView";

export default function IntegrationsPage() {
  const { workspace } = useAuth();
  return <IntegrationsView userRole={workspace?.role ?? "ANALYST_VIEWER"} />;
}
