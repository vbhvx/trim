"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api/client";
import { AuthShell, DarkError, DarkSuccess, darkButton } from "@/components/auth/AuthShell";

function VerifyEmail() {
  const token = useSearchParams().get("token");
  const [state, setState] = useState<"idle" | "working" | "done" | "failed">(token ? "working" : "idle");
  const [message, setMessage] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    api("/api/v1/auth/verify-email", { body: { token } })
      .then(() => setState("done"))
      .catch((e) => { setMessage(e.message); setState("failed"); });
  }, [token]);

  const resend = async () => {
    setMessage(null);
    try {
      await api("/api/v1/auth/resend-verification", { body: {} });
      setMessage("A new link is on its way.");
    } catch (e) {
      setMessage((e as Error).message === "Authentication required" ? "Log in first, then request a new link." : (e as Error).message);
    }
  };

  return (
    <AuthShell title="Confirm your email" footer={<Link href="/dashboard" className="text-indigo-400 underline hover:text-indigo-300">Go to Trim</Link>}>
      {state === "working" && <p className="text-sm text-slate-300">Confirming your address...</p>}
      {state === "done" && <DarkSuccess>Email confirmed. You can now create API keys and turn on emailed codes.</DarkSuccess>}
      {state === "failed" && <DarkError>{message}</DarkError>}
      {state === "idle" && <p className="text-sm text-slate-300">Open the link in your confirmation email. Need another one?</p>}
      {(state === "failed" || state === "idle") && (
        <>
          {state === "idle" && message && <DarkSuccess>{message}</DarkSuccess>}
          <button type="button" onClick={resend} className={darkButton}>Send a new link</button>
        </>
      )}
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmail />
    </Suspense>
  );
}
