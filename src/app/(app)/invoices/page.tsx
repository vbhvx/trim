"use client";

import { useAuth } from "@/components/auth/AuthContext";
import { InvoicesView } from "@/components/InvoicesView";

export default function InvoicesPage() {
  const { workspace } = useAuth();
  return <InvoicesView userRole={workspace?.role ?? "ANALYST_VIEWER"} />;
}
