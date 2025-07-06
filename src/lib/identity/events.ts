import prisma from "@/lib/prisma";

/** Appends to the account activity feed (Profile, dashboard). Never throws: logging must not break the action. */
export async function recordActivity(userId: string, action: string, detail?: string, ip?: string | null) {
  await prisma.activityEvent
    .create({ data: { userId, action, detail: detail ?? null, ip: ip ?? null } })
    .catch(() => undefined);
}

export async function notify(userId: string, title: string, body: string, href?: string) {
  await prisma.notification
    .create({ data: { userId, title, body, href: href ?? null } })
    .catch(() => undefined);
}
