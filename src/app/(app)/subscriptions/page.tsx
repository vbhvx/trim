"use client";

import { useAuth } from "@/components/auth/AuthContext";
import { SubscriptionsView } from "@/components/SubscriptionsView";

export default function SubscriptionsPage() {
  const { workspace } = useAuth();
  return <SubscriptionsView userRole={workspace?.role ?? "ANALYST_VIEWER"} />;
}
