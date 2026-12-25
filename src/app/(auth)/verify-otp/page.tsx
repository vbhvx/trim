"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api/client";
import { AuthShell, DarkError, DarkField, DarkSuccess, darkButton, darkInput } from "@/components/auth/AuthShell";

type Method = "totp" | "email" | "recovery";
const LABEL: Record<Method, string> = { totp: "Authenticator app", email: "Emailed code", recovery: "Recovery code" };

function OtpForm() {
  const next = useSearchParams().get("next");
  const [method, setMethod] = useState<Method>("totp");
  const [code, setCode] = useState("");
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Offer only the methods this account turned on.
  const [methods, setMethods] = useState<Method[]>(["totp", "email", "recovery"]);
  useEffect(() => {
    // The login response carried the methods; the page reads them again from the MFA-status probe.
    api<{ methods: Method[] }>("/api/v1/auth/mfa/methods").then((d) => { setMethods(d.methods); setMethod(d.methods[0]); }).catch(() => undefined);
  }, []);

  const send = async () => {
    setError(null);
    try {
      await api("/api/v1/auth/mfa/send-code", { body: {} });
      setInfo("We emailed you a 6-digit code.");
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api("/api/v1/auth/mfa/verify", { body: { method, code } });
      window.location.assign(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Two-factor check" subtitle="Enter a code to finish logging in." footer={<Link href="/login" className="text-indigo-400 underline hover:text-indigo-300">Start over</Link>}>
      <div className="flex gap-1 rounded-lg bg-slate-900 p-1" role="tablist">
        {methods.map((m) => (
          <button key={m} type="button" role="tab" aria-selected={method === m} onClick={() => { setMethod(m); setError(null); setInfo(null); }} className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium ${method === m ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"}`}>
            {LABEL[m]}
          </button>
        ))}
      </div>
      {info && <DarkSuccess>{info}</DarkSuccess>}
      {error && <DarkError>{error}</DarkError>}
      <form className="space-y-4" onSubmit={submit}>
        <DarkField label={method === "recovery" ? "Recovery code" : "6-digit code"}>
          <input required autoFocus autoComplete="one-time-code" inputMode={method === "recovery" ? "text" : "numeric"} value={code} onChange={(e) => setCode(e.target.value)} placeholder={method === "recovery" ? "xxxxx-xxxxx" : "123456"} className={darkInput} />
        </DarkField>
        {method === "email" && <button type="button" onClick={send} className="text-xs text-indigo-400 underline hover:text-indigo-300">Email me a code</button>}
        <button type="submit" disabled={loading} className={darkButton}>{loading ? "Checking..." : "Verify and log in"}</button>
      </form>
    </AuthShell>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense fallback={null}>
      <OtpForm />
    </Suspense>
  );
}
