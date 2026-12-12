"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Check, Copy, Download, Pencil } from "lucide-react";
import { StatusChip, type StatusTone } from "@physio/ui";
import { MARKETING_LIVE, bookingLink, bookingLinkLabel } from "@/lib/marketing";
import { MarketingComingSoon } from "@/components/marketing-coming-soon";

type Marketing = {
    slug: string;
    slugEditable: boolean;
    stats: { visits: number; bookings: number; completed: number };
    recentBookings: { id: string; type: string; startsAt: string; status: string; patient: string }[];
    latestFlyer: { id: string; createdAt: string; outdated: boolean } | null;
};

const TYPE_LABEL: Record<string, string> = { ASSESSMENT: "First consultation", FOLLOW_UP: "Follow-up", FIRST_CONSULT: "First consultation" };
const STATUS: Record<string, { label: string; tone: StatusTone }> = {
    CONFIRMED: { label: "Booked", tone: "ok" },
    IN_PROGRESS: { label: "In progress", tone: "ok" },
    COMPLETED: { label: "Completed", tone: "ok" },
    NO_SHOW: { label: "Missed", tone: "warn" },
};

function when(iso: string) {
    const d = new Date(iso);
    const day = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
    if (day(d) === day(new Date())) return "today";
    return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lagos" });
}

export default function MarketingPage() {
    return MARKETING_LIVE ? <MarketingTools /> : <MarketingComingSoon />;
}

function MarketingTools() {
    const [data, setData] = useState<Marketing | null>(null);
    const [error, setError] = useState<{ code?: string; message: string } | null>(null);
    const [qr, setQr] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [editing, setEditing] = useState(false);
    const [slugDraft, setSlugDraft] = useState("");
    const [slugErr, setSlugErr] = useState<string | null>(null);
    const [savingSlug, setSavingSlug] = useState(false);

    useEffect(() => {
        fetch("/api/proxy/marketing/me", { credentials: "include" })
            .then(async r => {
                const b = await r.json().catch(() => ({}));
                if (!r.ok) throw Object.assign(new Error((b as { message?: string }).message ?? "Could not load marketing."), { code: (b as { code?: string }).code });
                setData(b as Marketing);
            })
            .catch((e: Error & { code?: string }) => setError({ message: e.message, ...(e.code ? { code: e.code } : {}) }));
    }, []);

    const link = data ? bookingLink(data.slug) : "";
    useEffect(() => {
        if (!link) return;
        QRCode.toDataURL(link, { width: 1024, margin: 2, errorCorrectionLevel: "M", color: { dark: "#022449", light: "#ffffff" } })
            .then(setQr).catch(() => setQr(null));
    }, [link]);

    async function copy() {
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch { /* clipboard blocked: the link is visible to copy by hand */ }
    }

    async function saveSlug() {
        setSavingSlug(true); setSlugErr(null);
        try {
            const r = await fetch("/api/proxy/marketing/me/slug", {
                method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include",
                body: JSON.stringify({ slug: slugDraft }),
            });
            const b = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error((b as { message?: string }).message ?? "Could not change your link.");
            setData(d => (d ? { ...d, slug: (b as { slug: string }).slug, slugEditable: false } : d));
            setEditing(false);
        } catch (e) {
            setSlugErr((e as Error).message);
        } finally {
            setSavingSlug(false);
        }
    }

    if (error) {
        return (
            <div className="mk-page">
                <header className="mk-head"><div><h1>Marketing</h1></div></header>
                <div className="card mk-card">
                    <p className="mk-muted" style={{ margin: 0 }}>
                        {error.code === "NOT_APPROVED" ? "Marketing tools open once your profile is approved." : error.message}
                    </p>
                </div>
            </div>
        );
    }
    if (!data) return <div className="mk-page"><p className="mk-muted">Loading…</p></div>;

    const whatsapp = `https://wa.me/?text=${encodeURIComponent(`Book an online session with me on Rehab360: ${link}`)}`;

    return (
        <div className="mk-page">
            <header className="mk-head">
                <div>
                    <h1>Marketing</h1>
                    <p className="mk-muted">Your booking link, QR code and flyers</p>
                </div>
                <Link href="/pro/marketing/flyer" className="btn only-desktop-flex mk-head-btn">Create a flyer</Link>
            </header>

            <div className="mk-grid">
                <div className="mk-col">
                    <section className="card mk-card" aria-labelledby="mk-link">
                        <label id="mk-link" htmlFor="mk-link-input" className="mk-label">Your booking link</label>
                        <input id="mk-link-input" className="in mk-link" readOnly value={bookingLinkLabel(data.slug)} onFocus={e => e.currentTarget.select()} />
                        <div className="mk-row">
                            <button type="button" className="btn btn2" onClick={() => void copy()}>
                                {copied ? <><Check size={18} strokeWidth={2} aria-hidden /> Copied</> : <><Copy size={18} strokeWidth={2} aria-hidden /> Copy link</>}
                            </button>
                            <a className="btn" href={whatsapp} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
                        </div>
                        {data.slugEditable && !editing && (
                            <button type="button" className="mk-text-btn" onClick={() => { setSlugDraft(data.slug); setEditing(true); }}>
                                <Pencil size={16} strokeWidth={2} aria-hidden /> Change link (you can do this once)
                            </button>
                        )}
                        {editing && (
                            <div className="mk-slug-edit">
                                <label htmlFor="mk-slug" className="mk-label">New link</label>
                                <div className="mk-slug-field">
                                    <span className="mk-muted">{bookingLinkLabel("")}</span>
                                    <input id="mk-slug" className="in" value={slugDraft} maxLength={40} autoCapitalize="none" autoCorrect="off" spellCheck={false}
                                        onChange={e => setSlugDraft(e.target.value.toLowerCase())} aria-describedby="mk-slug-help" />
                                </div>
                                <p id="mk-slug-help" className="mk-help">3–40 lowercase letters, numbers or hyphens. You can only change it once; your old link stops working.</p>
                                {slugErr && <p role="alert" className="mk-err">{slugErr}</p>}
                                <div className="mk-row">
                                    <button type="button" className="btn btn2" onClick={() => setEditing(false)}>Cancel</button>
                                    <button type="button" className="btn" disabled={savingSlug || slugDraft.length < 3} onClick={() => void saveSlug()}>{savingSlug ? "Saving…" : "Save link"}</button>
                                </div>
                            </div>
                        )}
                    </section>

                    <section className="card mk-card mk-qr" aria-labelledby="mk-qr-title">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {qr ? <img src={qr} alt={`QR code for ${bookingLinkLabel(data.slug)}`} width={112} height={112} /> : <div className="mk-qr-ph" aria-hidden />}
                        <div className="mk-qr-text">
                            <h2 id="mk-qr-title">Your QR code</h2>
                            <p className="mk-muted">Put it on a poster, a card or your clinic desk.</p>
                            {qr && <a className="btn btn2" href={qr} download={`rehab360-qr-${data.slug}.png`}><Download size={18} strokeWidth={2} aria-hidden /> Download</a>}
                        </div>
                    </section>

                    <div className="mk-stats">
                        <div className="card mk-stat"><span>Link visits</span><b>{data.stats.visits}</b></div>
                        <div className="card mk-stat"><span>Bookings</span><b>{data.stats.bookings}</b></div>
                        <div className="card mk-stat"><span>Completed</span><b>{data.stats.completed}</b></div>
                    </div>

                    <section className="card mk-card" aria-labelledby="mk-recent">
                        <h2 id="mk-recent">Recent bookings from your link</h2>
                        {data.recentBookings.length === 0 ? (
                            <p className="mk-muted" style={{ margin: 0 }}>No bookings from your link yet. Share it to get started.</p>
                        ) : (
                            <ul className="mk-list">
                                {data.recentBookings.map(b => (
                                    <li key={b.id}>
                                        <div>
                                            <div className="mk-name">{b.patient}</div>
                                            <div className="mk-muted">{TYPE_LABEL[b.type] ?? "Session"} · {when(b.startsAt)}</div>
                                        </div>
                                        <StatusChip tone={STATUS[b.status]?.tone ?? "info"}>{STATUS[b.status]?.label ?? b.status}</StatusChip>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>

                <div className="mk-col mk-col-first">
                    <section className="mk-promo">
                        <h2>Make a flyer in one minute</h2>
                        <p>Add your photo and share a ready-made flyer on WhatsApp, Instagram or print it.</p>
                        {data.latestFlyer?.outdated && (
                            <p className="mk-promo-note" role="status">Your profile, price or link changed since your last flyer. Make a new one so it stays accurate.</p>
                        )}
                        <Link href="/pro/marketing/flyer" className="mk-promo-btn">{data.latestFlyer?.outdated ? "Regenerate flyer" : "Create a flyer"}</Link>
                    </section>
                    <section className="card mk-card only-desktop">
                        <h2>Tips</h2>
                        <p className="mk-muted" style={{ margin: 0 }}>Post your flyer to your WhatsApp Status and groups. Add your link to your Instagram and LinkedIn bio.</p>
                    </section>
                </div>
            </div>
        </div>
    );
}
