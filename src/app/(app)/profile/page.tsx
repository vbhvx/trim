"use client";

import React, { useEffect, useState } from "react";
import { BadgeCheck, MailWarning } from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api/client";
import { activityLabel } from "@/lib/activity";
import { Button, Card, Field, Notice, PageHeader, formatDateTime, inputClass, useAsync } from "@/components/ui/kit";

interface Activity { id: string; action: string; detail: string | null; createdAt: string }


function ProfileContent() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const { busy, error, run } = useAsync();
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [activity, setActivity] = useState<Activity[]>([]);
  const [resent, setResent] = useState(false);

  useEffect(() => { if (user) { setName(user.name); setCompany(user.company ?? ""); setJobTitle(user.jobTitle ?? ""); } }, [user]);
  useEffect(() => { api<{ activity: Activity[] }>("/api/v1/account/activity").then((d) => setActivity(d.activity)).catch(() => undefined); }, []);

  if (!user) return null;
  const save = (e: React.FormEvent) => { e.preventDefault(); run(async () => { await updateProfile({ name: name.trim(), company: company.trim(), jobTitle: jobTitle.trim() }); toast.success("Profile saved."); }); };
  const resend = () => run(async () => { await api("/api/v1/auth/resend-verification", { body: {} }); setResent(true); });

  return (
    <>
      <PageHeader title="Profile" subtitle="Your personal information and recent account activity." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Personal information">
          <form onSubmit={save} className="space-y-4">
            {error && <Notice kind="error">{error}</Notice>}
            <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required className={inputClass} /></Field>
            <Field label="Company"><input value={company} onChange={(e) => setCompany(e.target.value)} maxLength={100} className={inputClass} /></Field>
            <Field label="Your role"><input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} maxLength={100} className={inputClass} /></Field>
            <Field label="Email"><input value={user.email} disabled className={inputClass} /></Field>
            <div className="flex items-center gap-2 text-sm">
              {user.emailVerifiedAt ? (
                <span className="flex items-center gap-1.5 text-emerald-700"><BadgeCheck className="h-4 w-4" /> Email verified</span>
              ) : (
                <>
                  <span className="flex items-center gap-1.5 text-amber-700"><MailWarning className="h-4 w-4" /> Email not verified</span>
                  <button type="button" onClick={resend} disabled={resent} className="text-xs font-semibold text-indigo-600 hover:underline disabled:text-slate-400">{resent ? "Link sent" : "Resend link"}</button>
                </>
              )}
            </div>
            <Button type="submit" busy={busy}>Save profile</Button>
          </form>
        </Card>

        <Card title="Connected accounts" description="Sign-in providers linked to this account.">
          <p className="text-sm text-slate-500">
            {user.passwordSet === false ? "You sign in with a connected provider and have no password." : "You sign in with your email and password."} Google and GitHub sign-in appear on the login page when the server is configured for them.
          </p>
        </Card>

        <div className="lg:col-span-2">
          <Card title="Activity history" description="The last 50 events on your account.">
            {activity.length === 0 ? <p className="text-sm text-slate-500">No activity yet.</p> : (
              <ul className="divide-y divide-slate-100">
                {activity.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="text-slate-900">{activityLabel(a.action)}{a.detail ? <span className="text-slate-500"> · {a.detail}</span> : null}</span>
                    <span className="flex-shrink-0 text-xs text-slate-400">{formatDateTime(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

export default function ProfilePage() {
  return <ProfileContent />;
}
