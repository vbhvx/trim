"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api/client";
import { DangerZone } from "@/components/account/DangerZone";
import { Button, Card, Field, Notice, PageHeader, inputClass, useAsync } from "@/components/ui/kit";

const CURRENCIES = ["USD", "EUR", "GBP", "INR", "CAD", "AUD", "JPY"];
const REGIONS = ["United States", "Canada", "United Kingdom", "European Union", "India", "Australia", "Japan", "Other"];
const LANGUAGES = [["en", "English"], ["es", "Spanish"], ["fr", "French"], ["de", "German"]];
const readableRole = (r: string) => r.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export default function SettingsPage() {
  const { user, workspace, workspaces, updateProfile, refresh, switchWorkspace } = useAuth();
  const toast = useToast();
  const { busy, error, run } = useAsync();
  const [form, setForm] = useState({ locale: "en", timezone: "UTC", theme: "system", notifyRecommendations: true, notifyInvoices: true, notifyWeeklyDigest: false });
  const [ws, setWs] = useState({ name: "", defaultCurrency: "USD", region: "United States" });

  useEffect(() => {
    if (!user) return;
    setForm({ locale: user.locale, timezone: user.timezone, theme: user.theme, notifyRecommendations: user.notifyRecommendations, notifyInvoices: user.notifyInvoices, notifyWeeklyDigest: user.notifyWeeklyDigest });
  }, [user]);
  useEffect(() => {
    if (workspace) setWs({ name: workspace.name, defaultCurrency: workspace.defaultCurrency ?? "USD", region: workspace.region ?? "United States" });
  }, [workspace]);

  if (!user) return null;
  const isOwner = workspace?.role === "ORGANIZATION_OWNER";

  return (
    <>
      <PageHeader title="Settings" subtitle="Your preferences, your workspaces and the account itself." />
      {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}
      <div className="space-y-6">
        <Card title="Account settings">
          <form className="grid max-w-xl gap-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await updateProfile({ ...form, theme: form.theme as "system" | "light" | "dark" }); toast.success("Settings saved."); }); }}>
            <Field label="Language"><select value={form.locale} onChange={(e) => setForm({ ...form, locale: e.target.value })} className={inputClass}>{LANGUAGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="Time zone"><input value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} className={inputClass} placeholder="America/New_York" /></Field>
            <Field label="Theme">
              <select value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value })} className={inputClass}>
                <option value="system">Match my device</option><option value="light">Light</option><option value="dark">Dark</option>
              </select>
            </Field>
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-slate-700">Email notifications</legend>
              {([["notifyRecommendations", "New savings recommendations"], ["notifyInvoices", "Invoice mismatches and overdue invoices"], ["notifyWeeklyDigest", "A weekly spend digest"]] as const).map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} className="h-4 w-4 rounded border-slate-300" /> {label}</label>
              ))}
            </fieldset>
            <div><Button type="submit" busy={busy}>Save settings</Button></div>
          </form>
        </Card>

        <Card id="workspaces" title="Workspaces" description="Each workspace is an organization with its own vendors, subscriptions and savings. Your role in it sets what you can do.">
          <ul className="mb-5 divide-y divide-slate-100 text-sm">
            {workspaces.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-slate-900">{w.name}{w.id === workspace?.id ? " (current)" : ""}</span>
                <span className="flex items-center gap-3 text-xs text-slate-500">{readableRole(w.role)}
                  {w.id !== workspace?.id && <button type="button" onClick={() => switchWorkspace(w.id)} className="font-semibold text-blue-600 hover:underline">Switch</button>}
                </span>
              </li>
            ))}
          </ul>
          {workspace && (
            <form className="grid max-w-xl gap-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/api/v1/account/workspace", { method: "PATCH", body: ws }); await refresh(); toast.success("Workspace saved."); }); }}>
              <h3 className="text-sm font-semibold text-slate-900">Current workspace</h3>
              {!isOwner && <Notice kind="info">Only an Organization Owner can change workspace settings.</Notice>}
              <Field label="Workspace name"><input value={ws.name} onChange={(e) => setWs({ ...ws, name: e.target.value })} maxLength={100} disabled={!isOwner} className={inputClass} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Reporting currency"><select value={ws.defaultCurrency} onChange={(e) => setWs({ ...ws, defaultCurrency: e.target.value })} disabled={!isOwner} className={inputClass}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
                <Field label="Region"><select value={ws.region} onChange={(e) => setWs({ ...ws, region: e.target.value })} disabled={!isOwner} className={inputClass}>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
              </div>
              <div><Button type="submit" busy={busy} disabled={!isOwner}>Save workspace</Button></div>
            </form>
          )}
        </Card>

        <DangerZone />
      </div>
    </>
  );
}
