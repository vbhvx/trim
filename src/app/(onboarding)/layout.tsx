import { redirect } from "next/navigation";
import { getCurrentUser, currentPath } from "@/lib/auth/guard";
import { AuthProvider } from "@/components/auth/AuthContext";

export const dynamic = "force-dynamic";

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(await currentPath())}`);
  if (user.onboardedAt || user.isDemo) redirect("/dashboard");
  return <AuthProvider>{children}</AuthProvider>;
}
