"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api/client";
import { PLANS, formatPrice, isPlanKey } from "@/lib/plans";
import { AuthShell, DarkError, DarkField, darkButton, darkInput } from "@/components/auth/AuthShell";
import { OAuthButtons } from "@/components/auth/OAuthButtons";

function SignupForm() {
  const params = useSearchParams();
  const planParam = params.get("plan");
  const plan = isPlanKey(planParam) ? PLANS[planParam] : null;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api("/api/v1/auth/register", {
        body: { name: name || undefined, email, password, plan: plan?.key, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      });
      // Signed in already; a verification email was sent but does not block anything. Onboarding is next.
      window.location.assign("/onboarding");
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your Trim account"
      subtitle="Free to start. No card needed."
      footer={<>Already have an account? <Link href="/login" className="text-indigo-400 underline hover:text-indigo-300">Log in</Link></>}
    >
      {plan && (
        <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs text-indigo-200" data-testid="plan-banner">
          You chose the <strong>{plan.name}</strong> plan ({formatPrice(plan.priceCents)}/month{plan.priceCents ? ", simulated billing: no real charge" : ""}). You can change it later in Billing.
        </div>
      )}
      <OAuthButtons />
      {error && <DarkError>{error}</DarkError>}
      <form className="space-y-4" onSubmit={submit}>
        <DarkField label="Name (optional)">
          <input type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" className={darkInput} />
        </DarkField>
        <DarkField label="Work email">
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={darkInput} />
        </DarkField>
        <DarkField label="Password (8+ characters)">
          <input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={darkInput} />
        </DarkField>
        <button type="submit" disabled={loading} className={darkButton}>{loading ? "Creating account..." : "Create account"}</button>
      </form>
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupForm />
    </Suspense>
  );
}
