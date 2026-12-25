"use client";

import React, { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import { api } from "@/lib/api/client";
import { Button, Card, Field, Notice, inputClass, useAsync } from "@/components/ui/kit";

/** Deactivation (reversible) and deletion (permanent). Both need the password, or the email for accounts without one. */
export function DangerZone() {
  const { user } = useAuth();
  const [mode, setMode] = useState<null | "deactivate" | "delete">(null);
  const [secret, setSecret] = useState("");
  const { busy, error, run } = useAsync();
  if (!user) return null;
  const label = user.passwordSet === false ? "Your email address" : "Your password";

  const confirm = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api(mode === "delete" ? "/api/v1/account/delete" : "/api/v1/account/deactivate", { body: { password: secret } });
      window.location.assign(mode === "delete" ? "/login?notice=deleted" : "/login?notice=deactivated");
    });
  };

  return (
    <Card tone="danger" title="Deactivate or delete account" description="Both need your password.">
      <div className="space-y-4">
        {user.isDemo && <Notice kind="warn">The demo account cannot be deactivated or deleted.</Notice>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-lg text-sm text-slate-600"><strong>Deactivate</strong> signs you out everywhere and pauses API keys. Your data is kept, and logging in again offers to reactivate.</p>
          <Button variant="secondary" disabled={user.isDemo} onClick={() => { setMode("deactivate"); setSecret(""); }}>Deactivate account</Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="max-w-lg text-sm text-slate-600"><strong>Delete</strong> permanently removes your account, sessions and API keys, and every workspace where you are the only member (its vendors, subscriptions, invoices, imports and recommendations). Workspaces with other members stay and ownership passes to another member. This cannot be undone.</p>
          <Button variant="danger" disabled={user.isDemo} onClick={() => { setMode("delete"); setSecret(""); }}><AlertTriangle className="h-4 w-4" /> Delete account</Button>
        </div>
      </div>

      {mode && (
        <div role="dialog" aria-modal="true" aria-label={mode === "delete" ? "Confirm deletion" : "Confirm deactivation"} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <form onSubmit={confirm} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className={`text-base font-bold ${mode === "delete" ? "text-rose-800" : "text-slate-900"}`}>{mode === "delete" ? "Permanently delete your account?" : "Deactivate your account?"}</h3>
            <p className="text-sm text-slate-600">{mode === "delete" ? "Everything is erased immediately. There is no grace period." : "You will be signed out on every device."}</p>
            {error && <Notice kind="error">{error}</Notice>}
            <Field label={`${label} to confirm`}><input type={user.passwordSet === false ? "email" : "password"} autoFocus required autoComplete="current-password" value={secret} onChange={(e) => setSecret(e.target.value)} className={inputClass} /></Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setMode(null)}>Cancel</Button>
              <Button type="submit" variant={mode === "delete" ? "danger" : "primary"} busy={busy}>{mode === "delete" ? "Delete forever" : "Deactivate"}</Button>
            </div>
          </form>
        </div>
      )}
    </Card>
  );
}
