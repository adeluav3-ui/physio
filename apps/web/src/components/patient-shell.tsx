"use client";

import { usePathname } from "next/navigation";
import { ArrowLeftRight, CalendarDays, ClipboardList, House, MessageSquare, Search, UserRound, Wallet } from "lucide-react";
import AppShell, { NAV_ICON as I, type NavItem } from "./app-shell";

// Phone tabs: Home, Find, Visits, Chat, Me. Everything else lives under Me.
const PRIMARY: NavItem[] = [
    { href: "/app",              label: "Home",   icon: <House {...I} />, exact: true },
    { href: "/app/physios",      label: "Find",   icon: <Search {...I} /> },
    { href: "/app/appointments", label: "Visits", icon: <CalendarDays {...I} /> },
    { href: "/app/messages",     label: "Chat",   icon: <MessageSquare {...I} /> },
];

const MORE: NavItem[] = [
    { href: "/app/plan",      label: "My exercise plan", icon: <ClipboardList {...I} /> },
    { href: "/app/referrals", label: "Referrals",        icon: <ArrowLeftRight {...I} /> },
    { href: "/app/wallet",    label: "Wallet",           icon: <Wallet {...I} /> },
    { href: "/app/profile",   label: "My profile",       icon: <UserRound {...I} /> },
];

const BARE = ["/app/onboarding", "/app/intake", "/app/session", "/app/triage", "/app/book", "/app/payments", "/app/wallet/callback"];

export default function PatientShell({ children, userName }: { children: React.ReactNode; userName?: string }) {
    const pathname = usePathname() ?? "";
    if (BARE.some(p => pathname.startsWith(p))) return <>{children}</>;
    return <AppShell primary={PRIMARY} more={MORE} userName={userName}>{children}</AppShell>;
}
