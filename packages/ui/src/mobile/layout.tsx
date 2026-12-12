"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { cn } from "../utils";

/**
 * Bottom action bar. Sticky to the bottom of the scrolling area, so content
 * scrolls above it and is never hidden. `desktopInline` turns it into a plain
 * left-aligned row from 1024px.
 */
export function StickyActionBar({ children, desktopInline, className }: {
    children: ReactNode;
    desktopInline?: boolean | undefined;
    className?: string | undefined;
}) {
    return <div className={cn("r-action-bar", desktopInline && "r-desktop-inline", className)}>{children}</div>;
}

export function PageHeader({ title, subtitle, back, actions, className }: {
    title: ReactNode;
    subtitle?: ReactNode | undefined;
    back?: { href: string; label: string } | undefined;
    actions?: ReactNode | undefined;
    className?: string | undefined;
}) {
    return (
        <div className={className}>
            {back && (
                <Link href={back.href} className="r-back"><ArrowLeft size={18} strokeWidth={2} aria-hidden /> {back.label}</Link>
            )}
            <div className="r-page-header">
                <div style={{ minWidth: 0 }}>
                    <h1 className="r-wrap-anywhere">{title}</h1>
                    {subtitle && <p>{subtitle}</p>}
                </div>
                {actions && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{actions}</div>}
            </div>
        </div>
    );
}

/** Top bar for full-screen flows (booking, session, flyer builder). */
export function AppBar({ title, backHref, onBack, backLabel = "Back", right }: {
    title: ReactNode;
    backHref?: string | undefined;
    onBack?: () => void | undefined;
    backLabel?: string | undefined;
    right?: ReactNode | undefined;
}) {
    const icon = <ArrowLeft size={20} strokeWidth={2} aria-hidden />;
    return (
        <header className="r-appbar">
            {backHref ? (
                <Link href={backHref} className="r-icon-btn" aria-label={backLabel}>{icon}</Link>
            ) : onBack ? (
                <button type="button" className="r-icon-btn" aria-label={backLabel} onClick={onBack}>{icon}</button>
            ) : <span style={{ width: 12 }} />}
            <div className="r-appbar-title">{title}</div>
            {right}
        </header>
    );
}

export interface BottomTab {
    href: string;
    label: string;
    icon: ReactNode;
    exact?: boolean | undefined;
    /** Extra paths that also mark this tab active. */
    also?: string[] | undefined;
    onClick?: () => void | undefined;
}

/**
 * Five-tab phone navigation. Rendered inside the app shell's nav, which turns
 * into the desktop sidebar from 1024px.
 */
export function BottomTabBar({ tabs, className }: { tabs: BottomTab[]; className?: string }) {
    const pathname = usePathname() ?? "";
    const isOn = (t: BottomTab) => {
        const paths = [t.href, ...(t.also ?? [])];
        return paths.some(p => (t.exact ? pathname === p : pathname === p || pathname.startsWith(p + "/")));
    };
    return (
        <>
            {tabs.map(t => {
                const on = isOn(t);
                const cls = cn("tab", on && "tabon");
                return t.onClick ? (
                    <button key={t.label} type="button" className={cls} onClick={t.onClick} aria-current={on ? "page" : undefined}
                        style={{ background: "none", border: "none", cursor: "pointer", fontFamily: "inherit" }}>
                        {t.icon}{t.label}
                    </button>
                ) : (
                    <Link key={t.label} href={t.href} className={cls} aria-current={on ? "page" : undefined}>{t.icon}{t.label}</Link>
                );
            })}
        </>
    );
}

/** Under-lined content tabs. `scroll` keeps them on one line with horizontal scroll. */
export function ContentTabs<T extends string>({ tabs, active, onChange, scroll, fill, label, className, idPrefix = "tab" }: {
    tabs: readonly { key: T; label: ReactNode; badge?: ReactNode }[];
    active: T;
    onChange: (k: T) => void;
    scroll?: boolean | undefined;
    fill?: boolean | undefined;
    label: string;
    className?: string | undefined;
    idPrefix?: string | undefined;
}) {
    return (
        <div role="tablist" aria-label={label} className={cn("r-tabs", scroll && "r-scroll-x", fill && "r-tabs-fill", className)}>
            {tabs.map(t => (
                <button key={t.key} type="button" role="tab" id={`${idPrefix}-${t.key}`} aria-selected={t.key === active}
                    aria-controls={`${idPrefix}-panel-${t.key}`} className="r-tab" onClick={() => onChange(t.key)}>
                    {t.label}{t.badge}
                </button>
            ))}
        </div>
    );
}
