"use client";

import React, { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api/client";
import { AuthShell, DarkError, DarkField, DarkSuccess, darkButton, darkInput } from "@/components/auth/AuthShell";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api("/api/v1/auth/forgot-password", { body: { email } });
      setSent(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle="We will email you a link." footer={<Link href="/login" className="text-indigo-400 underline hover:text-indigo-300">Back to log in</Link>}>
      {sent ? (
        <DarkSuccess>If that address has an account, a reset link is on its way. It works once and expires in an hour.</DarkSuccess>
      ) : (
        <form className="space-y-4" onSubmit={submit}>
          {error && <DarkError>{error}</DarkError>}
          <DarkField label="Email address">
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={darkInput} />
          </DarkField>
          <button type="submit" disabled={loading} className={darkButton}>{loading ? "Sending..." : "Send reset link"}</button>
        </form>
      )}
    </AuthShell>
  );
}
