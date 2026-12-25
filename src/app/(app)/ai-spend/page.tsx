"use client";

import { useAuth } from "@/components/auth/AuthContext";
import { AiExplorerView } from "@/components/AiExplorerView";

export default function AiSpendPage() {
  const { workspace } = useAuth();
  return <AiExplorerView userRole={workspace?.role ?? "ANALYST_VIEWER"} />;
}
