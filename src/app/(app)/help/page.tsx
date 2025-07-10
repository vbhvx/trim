"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { api } from "@/lib/api/client";
import { HELP_ARTICLES, searchArticles } from "@/lib/help-articles";
import { Button, Card, Field, Notice, PageHeader, inputClass, useAsync } from "@/components/ui/kit";

function HelpContent() {
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const { busy, error, run } = useAsync();
  const results = searchArticles(query);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const { id } = await api<{ id: string }>("/api/v1/support/threads", { body: { subject, body } });
      setSent(id); setSubject(""); setBody("");
    });
  };

  return (
    <>
      <PageHeader title="Help and support" subtitle="Search the help articles, or send a message to the team." />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card>
          <div className="relative mb-4">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input type="search" aria-label="Search help articles" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${HELP_ARTICLES.length} articles`} className={`${inputClass} pl-9`} />
          </div>
          {results.length === 0 ? <p className="text-sm text-slate-500">No article matches. Send us a message instead.</p> : (
            <ul className="divide-y divide-slate-100">
              {results.map((a) => (
                <li key={a.id}>
                  <details className="group py-3">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-900">{a.title}</span>
                      <span className="text-[10px] font-semibold uppercase text-slate-400">{a.category}</span>
                    </summary>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{a.body}</p>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Contact support" description="Opens a conversation in Messages. We reply there.">
          {sent ? (
            <Notice kind="success">Message sent. <Link href={`/messages?id=${sent}`} className="font-semibold underline">Open the conversation</Link></Notice>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              {error && <Notice kind="error">{error}</Notice>}
              <Field label="Subject"><input required minLength={3} maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} className={inputClass} /></Field>
              <Field label="What happened?"><textarea required minLength={5} maxLength={4000} rows={5} value={body} onChange={(e) => setBody(e.target.value)} className={inputClass} /></Field>
              <Button type="submit" busy={busy}>Send message</Button>
            </form>
          )}
        </Card>
      </div>
    </>
  );
}

export default function HelpPage() {
  return <HelpContent />;
}
