"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Circle, KeyRound, LifeBuoy, Play, Upload } from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import { api } from "@/lib/api/client";
import { LIMIT_LABEL, LimitKey } from "@/lib/plans";
import { formatMoney } from "@/lib/financial/decimal";
import { activityLabel } from "@/lib/activity";
import { Card, LinkButton, Meter, PageHeader, formatDateTime } from "@/components/ui/kit";

interface Overview {
  plan: { key: string; name: string; limits: Record<LimitKey, number | null> };
  usage: Record<LimitKey, number>;
  checklist: Array<{ key: string; title: string; description: string; done: boolean; href: string }>;
  counts: { subscriptions: number; vendors: number; openRecommendations: number; unreadNotifications: number; openConversations: number };
  activity: Array<{ id: string; action: string; detail: string | null; createdAt: string }>;
}

interface Summary { normalizedMonthlyRecurring: string; potentialSavingsAwaitingReview: string; verifiedRealizedSavings: string }

export default function DashboardPage() {
  const { user, workspace } = useAuth();
  const [data, setData] = useState<Overview | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    api<Overview>("/api/v1/account/overview").then(setData).catch(() => setError(true));
    api<Summary>("/api/v1/costs/summary").then(setSummary).catch(() => undefined);
  }, []);

  if (error) return <p className="text-sm text-rose-600">The dashboard could not load. Refresh to try again.</p>;
  if (!data) return <p className="text-sm text-slate-500">Loading...</p>;

  const open = data.checklist.filter((c) => !c.done);
  const stats = [
    { label: "Tracked subscriptions", value: data.counts.subscriptions, href: "/subscriptions" },
    { label: "Vendors", value: data.counts.vendors, href: "/vendors" },
    { label: "Open recommendations", value: data.counts.openRecommendations, href: "/recommendations" },
    { label: "Unread notifications", value: data.counts.unreadNotifications, href: "/notifications" },
    { label: "Open conversations", value: data.counts.openConversations, href: "/messages" },
  ];
  const currency = workspace?.defaultCurrency ?? "USD";

  return (
    <>
      <PageHeader
        title={`Welcome back, ${user?.name.split(" ")[0] ?? ""}`}
        subtitle={`${workspace?.name ?? "Your workspace"} on the ${data.plan.name} plan.`}
        action={<LinkButton href="/analytics" variant="secondary">Full spend analytics <ArrowRight className="h-4 w-4" /></LinkButton>}
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-slate-300">
            <p className="text-2xl font-bold text-slate-900" data-testid={`stat-${s.label}`}>{s.value}</p>
            <p className="mt-1 text-xs text-slate-500">{s.label}</p>
          </Link>
        ))}
      </div>

      {summary && (
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs text-slate-500">Monthly recurring spend</p><p className="mt-1 text-xl font-bold text-slate-900">{formatMoney(summary.normalizedMonthlyRecurring, currency)}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs text-slate-500">Savings awaiting review</p><p className="mt-1 text-xl font-bold text-amber-600">{formatMoney(summary.potentialSavingsAwaitingReview, currency)}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs text-slate-500">Verified realized savings</p><p className="mt-1 text-xl font-bold text-emerald-600">{formatMoney(summary.verifiedRealizedSavings, currency)}</p></div>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Quick actions">
            <div className="flex flex-wrap gap-3">
              <LinkButton href="/imports" variant="primary"><Upload className="h-4 w-4" /> Import a CSV</LinkButton>
              <LinkButton href="/recommendations"><Play className="h-4 w-4" /> Run analysis</LinkButton>
              <LinkButton href="/security#api-keys"><KeyRound className="h-4 w-4" /> Create API key</LinkButton>
              <LinkButton href="/help"><LifeBuoy className="h-4 w-4" /> Get help</LinkButton>
            </div>
          </Card>

          <Card title="Get started" description={open.length ? `${open.length} of ${data.checklist.length} steps left.` : "All steps done."}>
            <ul className="space-y-3" data-testid="checklist">
              {data.checklist.map((it) => (
                <li key={it.key} className="flex items-start gap-3">
                  {it.done ? <Check className="mt-0.5 h-4 w-4 text-emerald-600" /> : <Circle className="mt-0.5 h-4 w-4 text-slate-300" />}
                  <div className="flex-1">
                    <p className={`text-sm font-medium ${it.done ? "text-slate-400 line-through" : "text-slate-900"}`}>{it.title}</p>
                    <p className="text-xs text-slate-500">{it.description}</p>
                  </div>
                  {!it.done && <Link href={it.href} className="text-xs font-semibold text-blue-600 hover:underline">Do this</Link>}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Plan usage" description={`${data.plan.name} plan. Limits are on usage, not features.`}>
            <div className="space-y-4">
              {(Object.keys(LIMIT_LABEL) as LimitKey[]).map((k) => <Meter key={k} label={LIMIT_LABEL[k]} used={data.usage[k]} max={data.plan.limits[k]} />)}
            </div>
            <Link href="/billing" className="mt-4 inline-block text-xs font-semibold text-blue-600 hover:underline">Manage plan</Link>
          </Card>

          <Card title="Recent activity">
            {data.activity.length === 0 ? <p className="text-sm text-slate-500">Nothing yet.</p> : (
              <ul className="space-y-2">
                {data.activity.map((a) => (
                  <li key={a.id} className="text-sm">
                    <span className="text-slate-900">{activityLabel(a.action)}</span>
                    <span className="block text-xs text-slate-400">{formatDateTime(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/profile" className="mt-3 inline-block text-xs font-semibold text-blue-600 hover:underline">All activity</Link>
          </Card>
        </div>
      </div>
    </>
  );
}
