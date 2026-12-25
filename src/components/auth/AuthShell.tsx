import React from "react";
import Link from "next/link";
import { TrendingDown } from "lucide-react";

/** Dark centred card used by login, signup, recovery and verification pages . */
export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-900 py-12 sm:px-6 lg:px-8">
      <div className="text-center sm:mx-auto sm:w-full sm:max-w-md">
        <Link href="/" aria-label="Trim home" className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/30"><TrendingDown className="h-6 w-6 stroke-[2.5]" /></Link>
        <h1 className="text-2xl font-extrabold tracking-tight text-white">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-slate-400">{subtitle}</p>}
      </div>
      <div className="mt-8 px-4 sm:mx-auto sm:w-full sm:max-w-md sm:px-0">
        <div className="space-y-5 rounded-2xl border border-slate-700/80 bg-slate-800/80 px-6 py-8 shadow-2xl backdrop-blur sm:px-10">{children}</div>
        {footer && <div className="mt-6 text-center text-xs text-slate-400">{footer}</div>}
      </div>
    </div>
  );
}

export const darkInput =
  "w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500";

export function DarkField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-300">{label}</span>
      {children}
    </label>
  );
}

export function DarkError({ children }: { children: React.ReactNode }) {
  return <div role="alert" className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-3 text-xs font-medium text-rose-300">{children}</div>;
}

export function DarkSuccess({ children }: { children: React.ReactNode }) {
  return <div role="status" className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-300">{children}</div>;
}

export const darkButton =
  "w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-indigo-500 disabled:opacity-50";
