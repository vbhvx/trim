"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Circle, TrendingDown } from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api/client";
import { Button, Field, Notice, inputClass, useAsync } from "@/components/ui/kit";

const CURRENCIES = ["USD", "EUR", "GBP", "INR", "CAD", "AUD", "JPY"];
const REGIONS = ["United States", "Canada", "United Kingdom", "European Union", "India", "Australia", "Japan", "Other"];
const STEPS = ["Profile", "Preferences", "Initial setup", "Launch checklist"];

interface Item { key: string; title: string; description: string; done: boolean; href: string }

function NextButton({ onClick, label, busy }: { onClick: () => void; label: string; busy: boolean }) {
  return <Button onClick={onClick} busy={busy}>{label} <ArrowRight className="h-3.5 w-3.5" /></Button>;
}

export default function OnboardingPage() {
  const toast = useToast();
  const { user, workspace, isLoading, updateProfile, refresh } = useAuth();
  const { busy, error, run } = useAsync();

  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [theme, setTheme] = useState<"system" | "light" | "dark">("system");
  const [focus, setFocus] = useState<"SAAS" | "AI" | "BOTH">("BOTH");
  const [notify, setNotify] = useState({ notifyRecommendations: true, notifyInvoices: true, notifyWeeklyDigest: false });
  const [wsName, setWsName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [region, setRegion] = useState("United States");
  const [items, setItems] = useState<Item[]>([]);
  const [resent, setResent] = useState(false);

  // Resume where the user left off; the server is the source of truth for how far they got.
  useEffect(() => {
    if (!user || !workspace || ready) return;
    setName(user.name);
    setCompany(user.company ?? "");
    setJobTitle(user.jobTitle ?? "");
    setTheme((user.theme as typeof theme) || "system");
    setFocus(user.spendFocus);
    setNotify({ notifyRecommendations: user.notifyRecommendations, notifyInvoices: user.notifyInvoices, notifyWeeklyDigest: user.notifyWeeklyDigest });
    setWsName(workspace.name);
    setCurrency(workspace.defaultCurrency || "USD");
    setRegion(workspace.region ?? "United States");
    setStep(Math.min(user.onboardingStep, 3));
    setReady(true);
  }, [user, workspace, ready]);

  useEffect(() => {
    if (step === 3 && ready) api<{ checklist: Item[] }>("/api/v1/account/overview?only=checklist").then((d) => setItems(d.checklist)).catch(() => undefined);
  }, [step, ready]);

  if (isLoading || !user || !ready) return <div className="flex h-screen items-center justify-center text-slate-400">Loading...</div>;

  const advance = (done: number, save: () => Promise<unknown>) =>
    run(async () => {
      await save();
      await updateProfile({ onboardingStep: Math.max(done, user.onboardingStep) });
      setStep(done);
    });

  const saveProfile = () => advance(1, () => updateProfile({ name: name.trim() || user.name, company: company.trim(), jobTitle: jobTitle.trim() }));
  const savePrefs = () => advance(2, () => updateProfile({ theme, spendFocus: focus, ...notify }));
  const saveSetup = () =>
    advance(3, async () => {
      await api("/api/v1/account/workspace", { method: "PATCH", body: { name: wsName.trim() || workspace?.name, defaultCurrency: currency, region } });
      await refresh();
    });

  const finish = () =>
    run(async () => {
      await updateProfile({ onboarded: true });
      toast.success("Your workspace is ready.");
      window.location.assign("/dashboard");
    });

  const resend = async () => {
    await run(() => api("/api/v1/auth/resend-verification", { body: {} }));
    setResent(true);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-lg space-y-6">
        <ol className="flex flex-wrap items-center justify-center gap-2" aria-label="Setup progress">
          {STEPS.map((label, i) => (
            <li key={label} className="flex items-center gap-2 text-xs font-semibold" aria-current={i === step ? "step" : undefined}>
              <span className={`flex h-6 w-6 items-center justify-center rounded-full border ${i < step ? "border-slate-900 bg-slate-900 text-white" : i === step ? "border-slate-900 text-slate-900" : "border-slate-300 text-slate-400"}`}>
                {i < step ? <Check className="h-3 w-3" /> : i + 1}
              </span>
              <span className={i === step ? "text-slate-900" : "text-slate-400"}>{label}</span>
              {i < STEPS.length - 1 && <span className="hidden h-px w-4 bg-slate-300 sm:block" />}
            </li>
          ))}
        </ol>

        <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          {error && <Notice kind="error">{error}</Notice>}

          {step === 0 && (
            <>
              <div className="space-y-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white"><TrendingDown className="h-5 w-5" /></div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Welcome to Trim</h1>
                <p className="text-sm text-slate-500">Tell us who you are. This shapes your own workspace.</p>
              </div>
              <Field label="Your name"><input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className={inputClass} /></Field>
              <Field label="Company (optional)"><input value={company} onChange={(e) => setCompany(e.target.value)} maxLength={100} className={inputClass} /></Field>
              <Field label="Your role (optional)" hint="For example: head of finance, IT administrator, engineering manager."><input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} maxLength={100} className={inputClass} /></Field>
              <div className="flex justify-end"><NextButton onClick={saveProfile} label="Continue" busy={busy} /></div>
            </>
          )}

          {step === 1 && (
            <>
              <div className="space-y-1">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Preferences</h1>
                <p className="text-sm text-slate-500">What you want to cut, how it looks, and which emails you want. Change them any time in Settings.</p>
              </div>
              <Field label="Spend you care about most">
                <select value={focus} onChange={(e) => setFocus(e.target.value as typeof focus)} className={inputClass}>
                  <option value="BOTH">SaaS subscriptions and AI usage</option>
                  <option value="SAAS">SaaS subscriptions</option>
                  <option value="AI">AI and API usage</option>
                </select>
              </Field>
              <Field label="Theme">
                <select value={theme} onChange={(e) => setTheme(e.target.value as typeof theme)} className={inputClass}>
                  <option value="system">Match my device</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </Field>
              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-slate-700">Email me about</legend>
                {([["notifyRecommendations", "New savings recommendations"], ["notifyInvoices", "Invoice mismatches and overdue invoices"], ["notifyWeeklyDigest", "A weekly spend digest"]] as const).map(([k, label]) => (
                  <label key={k} className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={notify[k]} onChange={(e) => setNotify({ ...notify, [k]: e.target.checked })} className="h-4 w-4 rounded border-slate-300" /> {label}
                  </label>
                ))}
              </fieldset>
              <div className="flex items-center justify-between">
                <Button variant="secondary" onClick={() => setStep(0)}><ArrowLeft className="h-3.5 w-3.5" /> Back</Button>
                <NextButton onClick={savePrefs} label="Continue" busy={busy} />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="space-y-1">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Initial setup</h1>
                <p className="text-sm text-slate-500">Name your workspace and choose the reporting currency. Spend in other currencies is converted to it.</p>
              </div>
              <Field label="Workspace name" hint="The organization your imports, subscriptions and savings belong to."><input value={wsName} onChange={(e) => setWsName(e.target.value)} maxLength={100} className={inputClass} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Reporting currency"><select value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputClass}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
                <Field label="Region"><select value={region} onChange={(e) => setRegion(e.target.value)} className={inputClass}>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
              </div>
              <div className="flex items-center justify-between">
                <Button variant="secondary" onClick={() => setStep(1)}><ArrowLeft className="h-3.5 w-3.5" /> Back</Button>
                <NextButton onClick={saveSetup} label="Continue" busy={busy} />
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="space-y-1">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Launch checklist</h1>
                <p className="text-sm text-slate-500">Your first steps in Trim. They stay on your dashboard until they are done.</p>
              </div>
              <ul className="space-y-3">
                {items.map((it) => (
                  <li key={it.key} className="flex items-start gap-3">
                    {it.done ? <Check className="mt-0.5 h-4 w-4 text-emerald-600" /> : <Circle className="mt-0.5 h-4 w-4 text-slate-300" />}
                    <div className="flex-1">
                      <p className={`text-sm font-medium ${it.done ? "text-slate-400 line-through" : "text-slate-900"}`}>{it.title}</p>
                      <p className="text-xs text-slate-500">{it.description}</p>
                      {it.key === "verify" && !it.done && (
                        <button type="button" onClick={resend} disabled={resent} className="mt-1 text-xs font-semibold text-indigo-600 hover:underline disabled:text-slate-400">{resent ? "Link sent" : "Resend verification email"}</button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-slate-500">You can do these after onboarding, from your dashboard.</p>
              <div className="flex items-center justify-between">
                <Button variant="secondary" onClick={() => setStep(2)}><ArrowLeft className="h-3.5 w-3.5" /> Back</Button>
                <Button onClick={finish} busy={busy}>Finish onboarding <ArrowRight className="h-3.5 w-3.5" /></Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
