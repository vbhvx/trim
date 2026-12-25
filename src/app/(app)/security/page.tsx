"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Copy, KeyRound, Monitor } from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api/client";
import { Button, Card, Field, Notice, PageHeader, formatDateTime, inputClass, useAsync } from "@/components/ui/kit";

interface Mfa { totp: boolean; emailOtp: boolean; recoveryRemaining: number }
interface SessionRow { id: string; device: string; ip: string | null; lastSeenAt: string; current: boolean }
interface KeyRow { id: string; name: string; prefix: string; lastUsedAt: string | null; createdAt: string }

function SecurityContent() {
  const { user } = useAuth();
  const toast = useToast();
  const { busy, error, run } = useAsync();
  const [mfa, setMfa] = useState<Mfa | null>(null);
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [confirmPw, setConfirmPw] = useState("");
  const [pw, setPw] = useState({ current: "", next: "" });
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [keyName, setKeyName] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [m, s, k] = await Promise.all([
      api<Mfa>("/api/v1/account/mfa"),
      api<{ sessions: SessionRow[] }>("/api/v1/account/sessions"),
      api<{ keys: KeyRow[] }>("/api/v1/account/api-keys"),
    ]);
    setMfa(m); setSessions(s.sessions); setKeys(k.keys);
  }, []);
  useEffect(() => { load().catch(() => undefined); }, [load]);

  if (!user || !mfa) return <><p className="text-sm text-slate-500">Loading...</p></>;
  const verified = !!user.emailVerifiedAt;
  const needPwLabel = user.passwordSet === false ? "Your email address" : "Your password";
  const copy = (text: string) => navigator.clipboard?.writeText(text).then(() => toast.success("Copied."));

  return (
    <>
      <PageHeader title="Security" subtitle="Two-factor sign-in, password, devices and API keys." />
      {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}
      <div className="space-y-6">
        <Card title="Two-factor authentication" description="Asked after your password. Not required to sign up.">
          <div className="space-y-5">
            <div>
              <div className="flex items-center justify-between gap-3">
                <div><p className="text-sm font-medium text-slate-900">Authenticator app</p><p className="text-xs text-slate-500">{mfa.totp ? `On. ${mfa.recoveryRemaining} recovery codes left.` : "Off."}</p></div>
                {!mfa.totp && !setup && <Button busy={busy} onClick={() => run(async () => setSetup(await api("/api/v1/account/mfa/totp", { method: "POST", body: {} })))} disabled={user.isDemo}>Set up</Button>}
              </div>
              {setup && (
                <div className="mt-3 space-y-3 rounded-lg bg-slate-50 p-4 text-sm">
                  <p>Add this key to your authenticator app (Google Authenticator, 1Password, Authy), then enter the 6-digit code it shows.</p>
                  <div className="flex items-center gap-2"><code className="break-all rounded bg-white px-2 py-1 font-mono text-xs" data-testid="totp-secret">{setup.secret}</code><button type="button" aria-label="Copy key" onClick={() => copy(setup.secret)}><Copy className="h-4 w-4 text-slate-500" /></button></div>
                  <p className="break-all text-xs text-slate-500">Or open <a className="text-indigo-600 underline" href={setup.uri}>this setup link</a>.</p>
                  <div className="flex gap-2"><input aria-label="Authenticator code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" placeholder="123456" className={inputClass} /><Button busy={busy} onClick={() => run(async () => { const r = await api<{ recoveryCodes: string[] }>("/api/v1/account/mfa/totp", { method: "PUT", body: { code } }); setCodes(r.recoveryCodes); setSetup(null); setCode(""); await load(); })}>Confirm</Button></div>
                </div>
              )}
              {mfa.totp && (
                <div className="mt-3 space-y-3">
                  <Field label={`${needPwLabel} (to change two-factor settings)`}><input type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} autoComplete="current-password" className={inputClass} /></Field>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" busy={busy} disabled={!confirmPw} onClick={() => run(async () => { const r = await api<{ recoveryCodes: string[] }>("/api/v1/account/mfa/recovery", { body: { password: confirmPw } }); setCodes(r.recoveryCodes); setConfirmPw(""); await load(); })}>Regenerate recovery codes</Button>
                    <Button variant="danger" busy={busy} disabled={!confirmPw} onClick={() => run(async () => { await api("/api/v1/account/mfa/totp", { method: "DELETE", body: { password: confirmPw } }); setConfirmPw(""); await load(); toast.success("Authenticator app turned off."); })}>Turn off</Button>
                  </div>
                </div>
              )}
              {codes && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm" data-testid="recovery-codes">
                  <p className="font-medium text-amber-900">Save these recovery codes now. Each works once and they are not shown again.</p>
                  <ul className="mt-2 grid grid-cols-2 gap-1 font-mono text-xs">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
                  <Button variant="secondary" className="mt-3" onClick={() => copy(codes.join("\n"))}>Copy all</Button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <div><p className="text-sm font-medium text-slate-900">Emailed code</p><p className="text-xs text-slate-500">{verified ? (mfa.emailOtp ? "On." : "Off.") : "Verify your email first."}</p></div>
              <Button variant="secondary" busy={busy} disabled={!verified || user.isDemo} onClick={() => run(async () => { await api("/api/v1/account/mfa/email", { method: "PUT", body: { enabled: !mfa.emailOtp } }); await load(); })}>{mfa.emailOtp ? "Turn off" : "Turn on"}</Button>
            </div>
          </div>
        </Card>

        {user.passwordSet !== false && (
          <Card title="Change password" description="Other devices are signed out when you change it.">
            <form className="grid max-w-md gap-3" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/api/v1/account/password", { body: { currentPassword: pw.current, newPassword: pw.next } }); setPw({ current: "", next: "" }); await load(); toast.success("Password changed."); }); }}>
              <Field label="Current password"><input type="password" required autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className={inputClass} /></Field>
              <Field label="New password (8+ characters)"><input type="password" required minLength={8} autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className={inputClass} /></Field>
              <div><Button type="submit" busy={busy} disabled={user.isDemo}>Change password</Button></div>
            </form>
          </Card>
        )}

        <Card title="Devices and sessions" description="Everywhere you are signed in.">
          <ul className="divide-y divide-slate-100">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="flex min-w-0 items-center gap-2"><Monitor className="h-4 w-4 flex-shrink-0 text-slate-400" /><span className="truncate text-slate-900">{s.device.slice(0, 70)}</span>{s.current && <span className="rounded bg-emerald-50 px-1.5 text-[10px] font-semibold text-emerald-700">THIS DEVICE</span>}</span>
                <span className="flex flex-shrink-0 items-center gap-3 text-xs text-slate-400">{s.ip} · {formatDateTime(s.lastSeenAt)}
                  {!s.current && <button type="button" onClick={() => run(async () => { await api(`/api/v1/account/sessions/${s.id}`, { method: "DELETE" }); await load(); })} className="font-semibold text-rose-600 hover:underline">Revoke</button>}
                </span>
              </li>
            ))}
          </ul>
          {sessions.length > 1 && <Button variant="secondary" className="mt-4" busy={busy} onClick={() => run(async () => { await api("/api/v1/account/sessions/revoke-others", { body: {} }); await load(); toast.success("Other sessions revoked."); })}>Revoke all other sessions</Button>}
        </Card>

        <Card id="api-keys" title="API keys" description="Call Trim's /api/v1 endpoints (costs, subscriptions, invoices, recommendations) with Authorization: Bearer <key>. A key acts as you in the current workspace. Needs a verified email.">
          {!verified && <div className="mb-4"><Notice kind="warn">Verify your email address to create API keys.</Notice></div>}
          {newKey && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm" data-testid="new-api-key">
              <p className="font-medium text-emerald-900">Copy your key now. It is not shown again.</p>
              <div className="mt-2 flex items-center gap-2"><code className="break-all rounded bg-white px-2 py-1 font-mono text-xs">{newKey}</code><button type="button" aria-label="Copy key" onClick={() => copy(newKey)}><Copy className="h-4 w-4 text-slate-500" /></button></div>
            </div>
          )}
          <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await api<{ key: string }>("/api/v1/account/api-keys", { body: { name: keyName } }); setNewKey(r.key); setKeyName(""); await load(); }); }}>
            <input aria-label="Key name" required value={keyName} onChange={(e) => setKeyName(e.target.value)} maxLength={60} placeholder="Key name, for example: finance dashboard" className={inputClass} />
            <Button type="submit" busy={busy} disabled={!verified || user.isDemo}><KeyRound className="h-4 w-4" /> Create key</Button>
          </form>
          <ul className="divide-y divide-slate-100">
            {keys.length === 0 && <li className="py-2 text-sm text-slate-500">No API keys.</li>}
            {keys.map((k) => (
              <li key={k.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="text-slate-900">{k.name} <code className="ml-1 text-xs text-slate-400">{k.prefix}...</code></span>
                <span className="flex items-center gap-3 text-xs text-slate-400">{k.lastUsedAt ? `Used ${formatDateTime(k.lastUsedAt)}` : "Never used"}
                  <button type="button" onClick={() => run(async () => { await api(`/api/v1/account/api-keys/${k.id}`, { method: "DELETE" }); await load(); })} className="font-semibold text-rose-600 hover:underline">Revoke</button>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

export default function SecurityPage() {
  return <SecurityContent />;
}
