import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth/guard";

export const dynamic = "force-dynamic";

/** Rule: an unknown address goes to the dashboard (logged in) or login (logged out). API paths stay real 404s. */
export default async function UnknownRoute() {
  if (((await headers()).get("x-pathname") || "").startsWith("/api")) notFound();
  redirect((await getCurrentUser()) ? "/dashboard" : "/login");
}
