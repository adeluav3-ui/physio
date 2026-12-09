import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import type { Metadata } from "next";
import { PRIVATE_ROBOTS } from "@/lib/site";

// Logged-in area: keep out of search results.
export const metadata: Metadata = { robots: PRIVATE_ROBOTS };

export const dynamic = "force-dynamic";

const tabs = [
  { href: "/app", label: "Home" },
  { href: "/app/appointments", label: "Appointments" },
  { href: "/app/program", label: "Program" },
  { href: "/app/messages", label: "Messages" },
  { href: "/app/profile", label: "Me" },
];

export default async function PatientLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/auth/login");
  if (user.role !== "PATIENT") redirect(user.role === "PHYSIO" ? "/pro" : "/admin");

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <main className="flex-1 pb-20 md:pb-0 md:pt-16">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 border-t border-border bg-surface md:inset-x-0 md:top-0 md:bottom-auto">
        <ul className="flex justify-around md:justify-center md:gap-8">
          {tabs.map((t) => (
            <li key={t.href}>
              <Link
                href={t.href}
                className="flex h-14 items-center px-3 text-sm font-medium text-text-muted hover:text-primary-600 md:h-16"
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}