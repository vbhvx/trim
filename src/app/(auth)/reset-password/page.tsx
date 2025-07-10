"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api/client";
import { AuthShell, DarkError, DarkField, darkButton, darkInput } from "@/components/auth/AuthShell";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api("/api/v1/auth/reset-password", { body: { token, password } });
      window.location.assign("/login?notice=reset");
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Choose a new password" subtitle="You will be signed out everywhere." footer={<Link href="/forgot-password" className="text-indigo-400 underline hover:text-indigo-300">Need a new link?</Link>}>
      {!token ? (
        <DarkError>This reset link is missing its token. Request a new one.</DarkError>
      ) : (
        <form className="space-y-4" onSubmit={submit}>
          {error && <DarkError>{error}</DarkError>}
          <DarkField label="New password (8+ characters)">
            <input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={darkInput} />
          </DarkField>
          <button type="submit" disabled={loading} className={darkButton}>{loading ? "Saving..." : "Set new password"}</button>
        </form>
      )}
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetForm />
    </Suspense>
  );
}
