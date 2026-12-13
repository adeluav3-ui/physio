"use client";

import { usePathname } from "next/navigation";
import { ArrowLeftRight, BookOpen, CalendarClock, CalendarDays, House, Megaphone, MessageSquare, Send, UserRound, Users, Wallet } from "lucide-react";
import AppShell, { NAV_ICON as I, type NavItem } from "./app-shell";

// The sidebar lists these first. Phones open it from the menu button in the top bar.
const PRIMARY: NavItem[] = [
    { href: "/pro",              label: "Home",     icon: <House {...I} />, exact: true },
    { href: "/pro/appointments", label: "Visits",   icon: <CalendarDays {...I} /> },
    { href: "/pro/patients",     label: "Patients", icon: <Users {...I} /> },
    { href: "/pro/messages",     label: "Chat",     icon: <MessageSquare {...I} /> },
];

const BARE = ["/pro/onboarding", "/pro/session"];

export default function ProShell({ children, userName, discipline, marketing = false, share = false }: {
    children: React.ReactNode;
    userName?: string;
    discipline?: string;
    /** Approved specialists also get Marketing (between Wallet and Profile). */
    marketing?: boolean;
    /** Approved specialists can send exercises by link (after Exercise library). */
    share?: boolean;
}) {
    const pathname = usePathname() ?? "";
    // The SOAP note keeps the sidebar on desktop; the live session page does not.
    const focus = /^\/pro\/session\/[^/]+\/note/.test(pathname) || pathname.startsWith("/pro/marketing/flyer");
    if (!focus && BARE.some(p => pathname.startsWith(p))) return <>{children}</>;

    const more: NavItem[] = [
        { href: "/pro/referrals",    label: "Referrals",        icon: <ArrowLeftRight {...I} /> },
        { href: "/pro/library",      label: "Exercise library", icon: <BookOpen {...I} /> },
        ...(share ? [{ href: "/pro/share", label: "Share exercises", icon: <Send {...I} /> }] : []),
        { href: "/pro/availability", label: "Availability",     icon: <CalendarClock {...I} /> },
        { href: "/pro/wallet",       label: "Wallet",           icon: <Wallet {...I} /> },
        ...(marketing ? [{ href: "/pro/marketing", label: "Marketing", icon: <Megaphone {...I} /> }] : []),
        { href: "/pro/profile",      label: "My profile",       icon: <UserRound {...I} /> },
    ];

    return (
        <AppShell phoneNav="sidebar" primary={PRIMARY} more={more} logoSub={discipline} userName={userName} contentClassName="pro-content" focus={focus}>
            {children}
        </AppShell>
    );
}
