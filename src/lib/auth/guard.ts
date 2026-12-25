import { headers } from "next/headers";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { getSession } from "./session";

export const currentPath = async () => (await headers()).get("x-pathname") || "/dashboard";

/** The signed-in, active user from the database (with the active workspace), or null. Server components and layouts only. */
export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;
  return prisma.user.findUnique({ where: { id: session.userId } });
}

/** Rule: logged-out visitors go to login and are returned to the page they asked for. */
export async function requireUserOrLogin() {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(await currentPath())}`);
  return user;
}

/** Destination after login when no `next` was given. Unfinished onboarding always wins. */
export const homeFor = (user: { onboardedAt: Date | null; isDemo: boolean }) =>
  user.onboardedAt || user.isDemo ? "/dashboard" : "/onboarding";
