"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { LogOut, Menu, User, X } from "lucide-react";
import { BottomSheet, cn } from "@physio/ui";
import { SignOutButton } from "./sign-out-button";

export type NavItem = { href: string; label: string; icon: ReactNode; exact?: boolean };

const ICON = { size: 20, strokeWidth: 2, "aria-hidden": true } as const;
export { ICON as NAV_ICON };

/**
 * Patient and pro shell. Phones (below 1024px): top bar, scrolling content and a
 * five-tab bottom bar whose last tab, "Me", opens a sheet with the other pages.
 * From 1024px: 220px left sidebar listing every page.
 * With phoneNav="sidebar" phones get no bottom bar: a menu button in the top bar
 * opens the same sidebar as a slide-in panel from the left.
 */
export default function AppShell({ children, primary, more, logoSub, userName, contentClassName, focus = false, phoneNav = "tabs" }: {
    children: ReactNode;
    /** Four tabs shown on phones before "Me", and first in the sidebar. */
    primary: NavItem[];
    /** Pages under "Me" on phones; listed after `primary` in the sidebar. */
    more: NavItem[];
    logoSub?: string | undefined;
    userName?: string | undefined;
    contentClassName?: string | undefined;
    /** Focused task page: no shell on phones (the page draws its own header and
     *  sticky bar); the sidebar still shows from 1024px. */
    focus?: boolean | undefined;
    /** Phones: bottom tab bar (default) or a slide-in sidebar opened from the top bar. */
    phoneNav?: "tabs" | "sidebar" | undefined;
}) {
    const pathname = usePathname() ?? "";
    const side = phoneNav === "sidebar";
    const [meOpen, setMeOpen] = useState(false);
    const [navOpen, setNavOpen] = useState(false);
    const menuBtn = useRef<HTMLButtonElement>(null);
    const closeBtn = useRef<HTMLButtonElement>(null);
    useEffect(() => { setMeOpen(false); setNavOpen(false); }, [pathname]);

    // Slide-in sidebar: Escape closes it, focus moves in when it opens and back to the menu button when it closes.
    const wasOpen = useRef(false);
    useEffect(() => {
        if (!navOpen) {
            if (wasOpen.current) menuBtn.current?.focus();
            wasOpen.current = false;
            return;
        }
        wasOpen.current = true;
        closeBtn.current?.focus();
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setNavOpen(false); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [navOpen]);
    // Close it if the window grows to the desktop layout, where the sidebar is always shown.
    useEffect(() => {
        if (!side) return;
        const mq = window.matchMedia("(min-width: 1024px)");
        const onChange = () => { if (mq.matches) setNavOpen(false); };
        mq.addEventListener("change", onChange);
        return () => mq.removeEventListener("change", onChange);
    }, [side]);

    const isActive = (i: NavItem) =>
        i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(i.href + "/");
    const meActive = more.some(isActive);

    return (
        <div className={cn("app-shell", focus && "app-shell-focus", side && "app-shell-side", navOpen && "app-nav-open")}>
            <div className="brand-strip" />
            <div className="app-shell-inner">
                <div className="app-topbar">
                    {side && (
                        <button ref={menuBtn} type="button" className="app-menu-btn" onClick={() => setNavOpen(true)}
                            aria-label="Open menu" aria-expanded={navOpen} aria-controls="app-nav">
                            <Menu size={24} strokeWidth={2} aria-hidden />
                        </button>
                    )}
                    <div style={{ minWidth: 0, flex: side ? 1 : undefined }}>
                        <img src="/brand/logo-horizontal-web.png" alt="Rehab360" style={{ height: 28, width: "auto", display: "block" }} />
                        {logoSub && <div style={{ font: "400 12px 'Figtree',sans-serif", color: "#4f6478", marginTop: 2 }}>{logoSub}</div>}
                    </div>
                </div>

                <div className="app-content">
                    <div className={contentClassName}>{children}</div>
                </div>

                {side && navOpen && <div className="app-nav-overlay" onClick={() => setNavOpen(false)} aria-hidden="true" />}

                <nav id="app-nav" className="tabs" aria-label="Main navigation">
                    <div className="tabs-logo">
                        <div className="tabs-logo-row">
                            <div style={{ minWidth: 0 }}>
                                <img src="/brand/logo-horizontal-web.png" alt="Rehab360" style={{ height: 36, width: "auto", display: "block", marginBottom: 4 }} />
                                {logoSub && <div style={{ font: "400 12px 'Figtree',sans-serif", color: "#4f6478", padding: "0 0 12px" }}>{logoSub}</div>}
                            </div>
                            {side && (
                                <button ref={closeBtn} type="button" className="app-nav-close" onClick={() => setNavOpen(false)} aria-label="Close menu">
                                    <X size={24} strokeWidth={2} aria-hidden />
                                </button>
                            )}
                        </div>
                    </div>

                    {primary.map(t => (
                        <Link key={t.href} href={t.href} className={cn("tab", isActive(t) && "tabon")} aria-current={isActive(t) ? "page" : undefined}>
                            {t.icon}{t.label}
                        </Link>
                    ))}

                    {!side && (
                        <button type="button" onClick={() => setMeOpen(true)} aria-haspopup="dialog" aria-expanded={meOpen}
                            className={cn("tab tab-phone-only", (meOpen || meActive) && "tabon")}
                            style={{ background: "none", border: "none", cursor: "pointer", fontFamily: "inherit" }}>
                            <User {...ICON} />Me
                        </button>
                    )}

                    {more.map(t => (
                        <Link key={t.href} href={t.href} className={cn("tab tab-desktop-only", isActive(t) && "tabon")} aria-current={isActive(t) ? "page" : undefined}>
                            {t.icon}{t.label}
                        </Link>
                    ))}

                    <div className="tabs-footer">
                        {userName && <div style={{ padding: "4px 10px 10px", font: "500 13px 'Figtree',sans-serif", color: "#4f6478" }}>{userName}</div>}
                        <SignOutButton className="btn btn2" style={{ width: "100%", minHeight: 44, fontSize: 14, display: "flex", alignItems: "center", gap: 6 }}>
                            <LogOut size={16} strokeWidth={2} aria-hidden /> Sign out
                        </SignOutButton>
                    </div>
                </nav>
            </div>

            {!side && <BottomSheet open={meOpen} onClose={() => setMeOpen(false)} title={userName ?? "Me"} description={logoSub}>
                <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                    {more.map(t => (
                        <li key={t.href}>
                            <Link href={t.href} aria-current={isActive(t) ? "page" : undefined} className={cn("me-link", isActive(t) && "me-link-on")}>
                                {t.icon}{t.label}
                            </Link>
                        </li>
                    ))}
                    <li>
                        <SignOutButton className="me-link me-link-danger" style={{ width: "100%", background: "none", border: 0, cursor: "pointer", fontFamily: "inherit" }}>
                            <LogOut {...ICON} /> Sign out
                        </SignOutButton>
                    </li>
                </ul>
            </BottomSheet>}
        </div>
    );
}
