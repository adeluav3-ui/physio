"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import type { LandingFocus } from "@physio/shared";

const LINKS = [
    { label: "How it works", href: "/#how" },
    { label: "What we treat", href: "/#services" },
    { label: "For specialists", href: "/#specialists" },
    { label: "FAQ", href: "/#faq" },
];

/** The one primary action in the menu follows the landing focus. */
const MENU_CTAS: Record<LandingFocus, { label: string; href: string }> = {
    specialists: { label: "Join the specialist waitlist", href: "/#specialists" },
    patients:    { label: "Find a specialist",            href: "/professionals" },
    balanced:    { label: "Find a specialist",            href: "/professionals" },
};

export default function LandingNavClient({ focus }: { focus: LandingFocus }) {
    const [open, setOpen] = useState(false);
    const cta = MENU_CTAS[focus];
    const close = () => setOpen(false);

    return (
        <header className="ln">
            <div className="ln-inner">
                <Link href="/" className="ln-logo" aria-label="Rehab360 home">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/brand/logo-horizontal-web.png" alt="Rehab360" width={720} height={142} />
                </Link>

                <nav className="ln-links" aria-label="Main">
                    {LINKS.map(l => <a key={l.href} href={l.href}>{l.label}</a>)}
                </nav>

                <div className="ln-actions">
                    <Link href="/auth/login" className="btn btn2">Log in</Link>
                    <Link href="/professionals" className="btn">Find a specialist</Link>
                </div>

                <Dialog.Root open={open} onOpenChange={setOpen}>
                    <Dialog.Trigger className="ln-burger" aria-label="Open menu">
                        <Menu size={24} strokeWidth={2} aria-hidden />
                    </Dialog.Trigger>
                    <Dialog.Portal>
                        <Dialog.Overlay className="ln-overlay" />
                        <Dialog.Content className="ln-drawer" aria-describedby={undefined}>
                            <div className="ln-drawer-head">
                                <Dialog.Title className="ln-drawer-title">Menu</Dialog.Title>
                                <Dialog.Close className="ln-close" aria-label="Close menu">
                                    <X size={24} strokeWidth={2} aria-hidden />
                                </Dialog.Close>
                            </div>
                            <nav aria-label="Main menu" className="ln-drawer-links">
                                {LINKS.map(l => (
                                    <a key={l.href} href={l.href} onClick={close}>
                                        {l.label}
                                        {l.href === "/#specialists" && <span className="ln-badge">Waitlist open</span>}
                                    </a>
                                ))}
                                <Link href="/services" onClick={close}>All services</Link>
                            </nav>
                            <div className="ln-drawer-foot">
                                <Link href={cta.href} className="btn" onClick={close}>{cta.label}</Link>
                                <div className="ln-drawer-row">
                                    <Link href="/auth/login" className="btn btn2" onClick={close}>Log in</Link>
                                    <Link href="/auth/signup" className="btn btn2" onClick={close}>Sign up</Link>
                                </div>
                            </div>
                        </Dialog.Content>
                    </Dialog.Portal>
                </Dialog.Root>
            </div>
        </header>
    );
}
