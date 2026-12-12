"use client";

import { useState } from "react";
import Link from "next/link";
import type { LandingFocus } from "@physio/shared";

const LINKS = [
    { label: "Services", href: "/services" },
    { label: "How it works", href: "/#how" },
    { label: "For professionals", href: "/#specialists" },
    { label: "FAQ", href: "/#faq" },
];

/** The one primary action in the mobile menu follows the landing focus. */
const MENU_CTAS: Record<LandingFocus, { label: string; href: string }> = {
    specialists: { label: "Apply as a Founding Specialist", href: "/auth/signup?as=pro" },
    patients:    { label: "Book a session",                 href: "/auth/signup?as=patient" },
    balanced:    { label: "Get started",                    href: "/auth/signup" },
};

export default function LandingNavClient({ focus }: { focus: LandingFocus }) {
    const [menuOpen, setMenuOpen] = useState(false);
    const MENU_CTA = MENU_CTAS[focus];

    return (
        <header style={{ borderBottom: "1px solid #d9e3ec", background: "#f4f8fb", position: "sticky", top: 0, zIndex: 100 }}>
            <div style={{ maxWidth: "1160px", margin: "0 auto", padding: "0 24px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "64px" }}>
                    {/* Logo */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <Link href="/"><img src="/brand/logo-horizontal-web.png" alt="Rehab360" width={720} height={142} style={{ height: "46px", width: "auto", display: "block" }} /></Link>

                    {/* Desktop nav */}
                    <nav className="landing-nav-desktop" style={{ display: "flex", gap: "24px", alignItems: "center", font: "500 15px 'Figtree',sans-serif" }}>
                        {LINKS.map(l => (
                            <a key={l.href} href={l.href} style={{ color: "#022449", textDecoration: "none" }}>{l.label}</a>
                        ))}
                        <Link href="/auth/login"
                            style={{ background: "none", border: "none", cursor: "pointer", font: "500 15px 'Figtree',sans-serif", color: "#022449", textDecoration: "none" }}>
                            Log in
                        </Link>
                        <Link href="/auth/signup" className="btn btn2"
                            style={{ minHeight: "40px", padding: "0 18px" }}>
                            Sign up
                        </Link>
                    </nav>

                    {/* Mobile hamburger */}
                    <button type="button" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen}
                        className="landing-nav-burger"
                        onClick={() => setMenuOpen(v => !v)}
                        style={{ display: "none", background: "none", border: "none", cursor: "pointer", padding: "8px", minWidth: "44px", minHeight: "44px", justifyContent: "center", color: "#022449" }}>
                        {menuOpen ? (
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                        ) : (
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
                            </svg>
                        )}
                    </button>
                </div>
            </div>

            {/* Mobile dropdown */}
            {menuOpen && (
                <div className="landing-nav-mobile">
                    <nav aria-label="Main menu" className="landing-nav-mobile-links">
                        {LINKS.map(l => (
                            <a key={l.href} href={l.href} onClick={() => setMenuOpen(false)} className="landing-nav-mobile-link">
                                {l.label}
                                {l.href === "/#specialists" && <span className="landing-nav-badge">Applications open</span>}
                            </a>
                        ))}
                    </nav>
                    <Link href={MENU_CTA.href} className="btn landing-nav-cta" onClick={() => setMenuOpen(false)}>{MENU_CTA.label}</Link>
                    <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
                        <Link href="/auth/login" className="btn btn2" style={{ flex: 1, minHeight: "46px", textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => setMenuOpen(false)}>Log in</Link>
                        <Link href="/auth/signup" className="btn btn2" style={{ flex: 1, minHeight: "46px", textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => setMenuOpen(false)}>Sign up</Link>
                    </div>
                </div>
            )}
        </header>
    );
}
