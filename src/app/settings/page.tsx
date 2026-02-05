"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Building2, LifeBuoy, LogOut, UserCircle } from "lucide-react";

interface Me {
  user: { id: string; email: string; name: string };
  currentOrganization: { id: string; name: string; defaultCurrency: string; role: string } | null;
  availableOrganizations: Array<{ id: string; name: string; role: string }>;
}

const readableRole = (r: string) => r.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export default function SettingsPage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "signed-out" | "error">("loading");
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    fetch("/api/v1/auth/me")
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (res.status === 401) return setStatus("signed-out");
        if (!json?.success) return setStatus("error");
        setMe(json.data);
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, []);

  const handleLogout = async () => {
    setSigningOut(true);
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Settings</h1>
            <p className="text-sm text-slate-500 mt-1">Your account, your organizations and signing out.</p>
          </div>
          <a href="/dashboard" className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 border border-slate-200 bg-white rounded-lg px-3 py-2 min-h-[44px]">
            <ArrowLeft className="w-4 h-4" /> Back to the console
          </a>
        </div>

        {status === "loading" && <p className="text-sm text-slate-500">Loading your account…</p>}
        {status === "error" && <p className="text-sm text-rose-600">Your account could not load. Refresh the page to try again.</p>}
        {status === "signed-out" && (
          <p className="text-sm text-slate-600">
            You are signed out. <a href="/dashboard" className="text-blue-600 hover:underline">Open the console</a> to sign in.
          </p>
        )}

        {me && (
          <>
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="flex items-center gap-2 font-semibold text-slate-900"><UserCircle className="w-5 h-5 text-slate-500" />Account</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
                <div><dt className="text-slate-500">Name</dt><dd className="font-medium text-slate-900">{me.user.name}</dd></div>
                <div><dt className="text-slate-500">Email</dt><dd className="font-medium text-slate-900">{me.user.email}</dd></div>
                {me.currentOrganization && (
                  <>
                    <div><dt className="text-slate-500">Current role</dt><dd className="font-medium text-slate-900">{readableRole(me.currentOrganization.role)}</dd></div>
                    <div><dt className="text-slate-500">Default currency</dt><dd className="font-medium text-slate-900">{me.currentOrganization.defaultCurrency}</dd></div>
                  </>
                )}
              </dl>
              <p className="text-xs text-slate-500">Switch roles from the role menu in the console header.</p>
            </section>

            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Building2 className="w-5 h-5 text-slate-500" />Organizations</h2>
              <ul className="divide-y divide-slate-100 text-sm">
                {me.availableOrganizations.map((o) => (
                  <li key={o.id} className="flex justify-between py-2">
                    <span className="text-slate-900">{o.name}{o.id === me.currentOrganization?.id ? " (current)" : ""}</span>
                    <span className="text-slate-500">{readableRole(o.role)}</span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <a href="/docs" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-slate-300 transition">
            <LifeBuoy className="w-5 h-5 text-slate-500" />
            <h3 className="font-semibold text-slate-900 mt-3">Help and support</h3>
            <p className="text-sm text-slate-500 mt-1">Read the docs, report a bug or contact the team.</p>
          </a>
          {status === "ready" && (
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="text-left bg-white rounded-2xl border border-slate-200 p-5 hover:border-rose-300 transition disabled:opacity-60"
            >
              <LogOut className="w-5 h-5 text-rose-500" />
              <h3 className="font-semibold text-slate-900 mt-3">{signingOut ? "Signing out…" : "Sign out"}</h3>
              <p className="text-sm text-slate-500 mt-1">End this session on this device.</p>
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
