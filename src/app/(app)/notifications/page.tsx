"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { api } from "@/lib/api/client";
import { Button, Card, PageHeader, formatDateTime } from "@/components/ui/kit";

interface Item { id: string; title: string; body: string; href: string | null; read: boolean; createdAt: string }

function NotificationsContent() {
  const [items, setItems] = useState<Item[] | null>(null);
  const load = useCallback(() => api<{ notifications: Item[] }>("/api/v1/notifications").then((d) => setItems(d.notifications)).catch(() => setItems([])), []);
  useEffect(() => { load(); }, [load]);

  const mark = async (body: { all?: boolean; id?: string }) => {
    await api("/api/v1/notifications", { body });
    load();
  };
  const unread = items?.filter((n) => !n.read).length ?? 0;

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle={unread ? `${unread} unread` : "You are all caught up."}
        action={<Button variant="secondary" onClick={() => mark({ all: true })} disabled={!unread}><CheckCheck className="h-4 w-4" /> Mark all read</Button>}
      />
      <Card>
        {items === null ? <p className="text-sm text-slate-500">Loading...</p> : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-slate-500"><Bell className="h-6 w-6 text-slate-300" />Nothing yet. Budget alerts, bills and account events show up here.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((n) => (
              <li key={n.id} className="flex items-start gap-3 py-3">
                <span className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ${n.read ? "bg-slate-200" : "bg-indigo-500"}`} aria-label={n.read ? "Read" : "Unread"} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900">{n.title}</p>
                  <p className="text-sm text-slate-500">{n.body}</p>
                  <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.createdAt)}</p>
                </div>
                <div className="flex flex-shrink-0 gap-3 text-xs font-semibold">
                  {n.href && <Link href={n.href} onClick={() => !n.read && mark({ id: n.id })} className="text-indigo-600 hover:underline">Open</Link>}
                  {!n.read && <button type="button" onClick={() => mark({ id: n.id })} className="text-slate-500 hover:underline">Mark read</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

export default function NotificationsPage() {
  return <NotificationsContent />;
}
