import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
import { AdminShell } from "@/components/admin-shell";
import type { Metadata } from "next";
import { PRIVATE_ROBOTS } from "@/lib/site";

// Logged-in area: keep out of search results.
export const metadata: Metadata = { robots: PRIVATE_ROBOTS };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    const user = await getSession();
    if (!user) redirect("/auth/login");
    if (user.role !== "ADMIN") redirect(user.role === "PATIENT" ? "/app" : "/pro");

    return <AdminShell userName={user.name}>{children}</AdminShell>;
}
