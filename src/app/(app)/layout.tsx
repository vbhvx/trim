import { redirect } from "next/navigation";
import { getCurrentUser, currentPath } from "@/lib/auth/guard";
import { AppFrame } from "@/components/layout/AppFrame";

export const dynamic = "force-dynamic";

/**
 * Gate for every signed-in page: logged out goes to login (and comes back), and unfinished onboarding
 * sends every page to /onboarding. Seeded demo accounts are pre-populated and skip onboarding.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(await currentPath())}`);
  if (!user.onboardedAt && !user.isDemo) redirect("/onboarding");
  return <AppFrame>{children}</AppFrame>;
}
