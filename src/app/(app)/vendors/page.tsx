"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth/AuthContext";
import { api } from "@/lib/api/client";
import { Button, Card, Field, Notice, PageHeader, inputClass, useAsync } from "@/components/ui/kit";

interface Vendor { id: string; name: string; category: string; website: string | null; billingCurrency: string; _count: { subscriptions: number; invoices: number } }

/** Explore, inside the app: the vendor catalogue for this workspace. "Track subscription" starts one for a vendor. */
export default function VendorsPage() {
  const { workspace } = useAuth();
  const [vendors, setVendors] = useState<Vendor[] | null>(null);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState({ name: "", category: "General SaaS", website: "" });
  const { busy, error, run } = useAsync();
  const load = useCallback(() => api<Vendor[]>("/api/v1/vendors").then(setVendors).catch(() => setVendors([])), []);
  useEffect(() => { load(); }, [load]);
  const canEdit = workspace && ["ORGANIZATION_OWNER", "ADMIN", "FINANCE_MANAGER", "IT_ADMIN"].includes(workspace.role);
  const shown = (vendors ?? []).filter((v) => `${v.name} ${v.category}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <>
      <PageHeader title="Vendors" subtitle="Every vendor in this workspace, with the subscriptions and invoices tracked for it." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <input type="search" aria-label="Search vendors" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search vendors or categories" className={`${inputClass} mb-4`} />
          {vendors === null ? <p className="text-sm text-slate-500">Loading...</p> : shown.length === 0 ? (
            <p className="text-sm text-slate-500">No vendors yet. Import subscriptions or add one.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {shown.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{v.name}</p>
                    <p className="text-xs text-slate-500">{v.category} · {v._count.subscriptions} subscriptions · {v._count.invoices} invoices</p>
                  </div>
                  <Link href="/subscriptions" className="flex-shrink-0 text-xs font-semibold text-blue-600 hover:underline">Subscriptions</Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Add a vendor" description={canEdit ? "Then track its subscriptions." : "Your role cannot add vendors."}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/api/v1/vendors", { body: { name: form.name, category: form.category, website: form.website } }); setForm({ name: "", category: "General SaaS", website: "" }); await load(); }); }}>
            {error && <Notice kind="error">{error}</Notice>}
            <Field label="Name"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} disabled={!canEdit} /></Field>
            <Field label="Category"><input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputClass} disabled={!canEdit} /></Field>
            <Field label="Website (optional)"><input type="url" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://" className={inputClass} disabled={!canEdit} /></Field>
            <Button type="submit" busy={busy} disabled={!canEdit}>Add vendor</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
