"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { upload } from "@vercel/blob/client";
import { Camera, ChevronLeft, Download, ImageUp, Share2 } from "lucide-react";
import { MarketingComingSoon } from "@/components/marketing-coming-soon";
import { Pill, PillRow, Select, StickyActionBar } from "@physio/ui";
import {
    FLYER_HEADLINES, FLYER_SIZES, FLYER_TEMPLATES,
    type FlyerOptions, type FlyerRequest, type FlyerSize, type FlyerTemplate,
} from "@physio/shared";
import { MARKETING_LIVE, bookingLink } from "@/lib/marketing";

type Me = {
    slug: string;
    photoConsentAt: string | null;
    flyer: { name: string; photoUrl: string | null; services: string[]; languages: string[]; sessionTypes: string[] };
};

const TEMPLATE_LABEL: Record<FlyerTemplate, string> = { NAVY: "Navy", WHITE: "White", GREEN: "Green" };
const TEMPLATE_SWATCH: Record<FlyerTemplate, string> = { NAVY: "var(--navy)", WHITE: "var(--surface)", GREEN: "var(--green-tint)" };
const MAX_PHOTO = 1200;

/**
 * Centre-crops to a square, scales to at most 1200px and re-encodes as JPEG.
 * Drawing through a canvas drops EXIF data (location, camera) from the file.
 */
async function preparePhoto(file: File): Promise<Blob> {
    const bitmap = await createImageBitmap(file);
    const side = Math.min(bitmap.width, bitmap.height);
    const out = Math.min(side, MAX_PHOTO);
    const canvas = document.createElement("canvas");
    canvas.width = out; canvas.height = out;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser could not process the photo.");
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, out, out);
    bitmap.close();
    return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error("Could not process the photo."))), "image/jpeg", 0.9));
}

function query(r: FlyerRequest, extra: Record<string, string> = {}) {
    const q = new URLSearchParams({
        size: r.size, template: r.template, headline: r.headline,
        services: r.options.services ? "1" : "0", sessionTypes: r.options.sessionTypes ? "1" : "0",
        price: r.options.price ? "1" : "0", languages: r.options.languages ? "1" : "0", ...extra,
    });
    return `/api/flyer?${q.toString()}`;
}

export default function FlyerBuilderPage() {
    return MARKETING_LIVE ? <FlyerBuilder /> : <MarketingComingSoon />;
}

function FlyerBuilder() {
    const [me, setMe] = useState<Me | null>(null);
    const [loadErr, setLoadErr] = useState<{ code?: string; message: string } | null>(null);
    const [step, setStep] = useState(1);

    // Photo
    const [photoUrl, setPhotoUrl] = useState<string | null>(null);
    const [consent, setConsent] = useState(false);
    const [consentSaved, setConsentSaved] = useState(false);
    const [photoBusy, setPhotoBusy] = useState(false);
    const [photoErr, setPhotoErr] = useState<string | null>(null);
    const uploadRef = useRef<HTMLInputElement>(null);
    const cameraRef = useRef<HTMLInputElement>(null);

    // Look
    const [size, setSize] = useState<FlyerSize>("SQUARE");
    const [template, setTemplate] = useState<FlyerTemplate>("NAVY");
    const [headline, setHeadline] = useState<string>(FLYER_HEADLINES[0]);
    const [options, setOptions] = useState<FlyerOptions>({ services: true, sessionTypes: true, price: true, languages: false });

    // Preview and share
    const [previewSrc, setPreviewSrc] = useState<string | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [previewErr, setPreviewErr] = useState<string | null>(null);
    const [saved, setSaved] = useState<{ key: string; pngUrl: string | null; pdfUrl: string | null } | null>(null);
    const [busy, setBusy] = useState(false);
    const [shareErr, setShareErr] = useState<string | null>(null);

    useEffect(() => {
        fetch("/api/proxy/marketing/me", { credentials: "include" })
            .then(async r => {
                const b = await r.json().catch(() => ({}));
                if (!r.ok) throw Object.assign(new Error((b as { message?: string }).message ?? "Could not load your profile."), { code: (b as { code?: string }).code });
                const m = b as Me;
                setMe(m);
                setPhotoUrl(m.flyer.photoUrl);
                setConsent(!!m.photoConsentAt && !!m.flyer.photoUrl);
                setConsentSaved(!!m.photoConsentAt && !!m.flyer.photoUrl);
            })
            .catch((e: Error & { code?: string }) => setLoadErr({ message: e.message, ...(e.code ? { code: e.code } : {}) }));
    }, []);

    const req: FlyerRequest = useMemo(() => ({ size, template, headline: headline as FlyerRequest["headline"], options }), [size, template, headline, options]);
    const reqKey = JSON.stringify(req);
    const ready = consentSaved && !!photoUrl;

    // Live preview: the same server render as the download, debounced.
    useEffect(() => {
        if (!ready) { setPreviewSrc(null); return; }
        const t = setTimeout(() => { setPreviewErr(null); setPreviewLoading(true); setPreviewSrc(query(req, { v: String(Date.now()) })); }, 250);
        return () => clearTimeout(t);
    }, [ready, reqKey]); // eslint-disable-line react-hooks/exhaustive-deps

    async function onPick(file: File | undefined) {
        if (!file) return;
        setPhotoErr(null); setPhotoBusy(true);
        try {
            const blob = await preparePhoto(file);
            const res = await upload(`flyer-photo-${Date.now()}.jpg`, blob, { access: "public", handleUploadUrl: "/api/upload", contentType: "image/jpeg" });
            setPhotoUrl(res.url);
            // A new photo needs fresh consent.
            setConsent(false); setConsentSaved(false);
        } catch (e) {
            setPhotoErr((e as Error).message || "Could not upload the photo. Please try again.");
        } finally {
            setPhotoBusy(false);
            if (uploadRef.current) uploadRef.current.value = "";
            if (cameraRef.current) cameraRef.current.value = "";
        }
    }

    /** Stores the photo with the consent and its time. Required before any flyer renders. */
    async function saveConsent(): Promise<boolean> {
        if (!photoUrl) { setPhotoErr("Please add a photo first."); return false; }
        if (!consent) { setPhotoErr("Please confirm you own this photo."); return false; }
        if (consentSaved) return true;
        setPhotoBusy(true); setPhotoErr(null);
        try {
            const r = await fetch("/api/proxy/marketing/me/photo", {
                method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include",
                body: JSON.stringify({ photoUrl, consent: true }),
            });
            const b = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error((b as { message?: string }).message ?? "Could not save your photo.");
            setConsentSaved(true);
            return true;
        } catch (e) {
            setPhotoErr((e as Error).message);
            return false;
        } finally {
            setPhotoBusy(false);
        }
    }

    /** Records this flyer (and keeps its files for 30 days) once per set of choices. */
    async function ensureSaved() {
        if (saved?.key === reqKey) return saved;
        const r = await fetch("/api/flyer", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: reqKey });
        const b = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error((b as { message?: string }).message ?? "Could not make the flyer.");
        const s = { key: reqKey, pngUrl: (b as { pngUrl: string | null }).pngUrl, pdfUrl: (b as { pdfUrl: string | null }).pdfUrl };
        setSaved(s);
        return s;
    }

    async function act(kind: "share" | "png" | "pdf" | "whatsapp") {
        setShareErr(null); setBusy(true);
        try {
            const s = await ensureSaved();
            const pngHref = s.pngUrl ?? query(req, { download: "1" });
            if (kind === "png" || kind === "pdf") {
                const href = kind === "pdf" ? (s.pdfUrl ?? query(req, { format: "pdf", download: "1" })) : pngHref;
                const a = document.createElement("a");
                a.href = href; a.download = `rehab360-flyer-${me?.slug}-${size.toLowerCase()}.${kind}`; a.rel = "noopener";
                document.body.appendChild(a); a.click(); a.remove();
                return;
            }
            const text = `Book an online session with me on Rehab360: ${bookingLink(me?.slug ?? "")}`;
            if (kind === "share") {
                const blob = await (await fetch(s.pngUrl ?? query(req))).blob();
                const file = new File([blob], `rehab360-flyer-${me?.slug}.png`, { type: "image/png" });
                if (navigator.canShare?.({ files: [file] })) {
                    await navigator.share({ files: [file], text });
                    return;
                }
            }
            // WhatsApp fallback: share the link (WhatsApp links cannot carry an image).
            window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
        } catch (e) {
            if ((e as Error).name !== "AbortError") setShareErr((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    if (loadErr) {
        return (
            <div className="fl-page">
                <div className="card mk-card" style={{ marginTop: 16 }}>
                    <p className="mk-muted" style={{ margin: 0 }}>
                        {loadErr.code === "NOT_APPROVED" ? "Flyers open once your profile is approved." : loadErr.message}
                    </p>
                    <Link href="/pro" className="btn btn2" style={{ marginTop: 12, alignSelf: "flex-start" }}>Back to home</Link>
                </div>
            </div>
        );
    }
    if (!me) return <div className="fl-page"><p className="mk-muted">Loading…</p></div>;

    const initials = me.flyer.name.split(/\s+/).map(w => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

    const photoCard = (
        <section className="card fl-card" aria-labelledby="fl-photo">
            <h2 id="fl-photo" className="only-desktop">1 · Photo</h2>
            <h2 className="only-phone fl-step-title">Add your photo</h2>
            <div className="fl-photo">
                <div className="fl-avatar" aria-hidden>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {photoUrl ? <img src={photoUrl} alt="" /> : initials}
                </div>
                <div className="fl-photo-side">
                    <p className="mk-muted only-phone" style={{ margin: 0 }}>A clear, front-facing photo of you works best. It is cropped to a circle.</p>
                    <div className="fl-photo-btns">
                        <button type="button" className="btn btn2" disabled={photoBusy} onClick={() => uploadRef.current?.click()}>
                            <ImageUp size={18} strokeWidth={2} aria-hidden /> {photoUrl ? "Change photo" : "Upload photo"}
                        </button>
                        <button type="button" className="btn btn2" disabled={photoBusy} onClick={() => cameraRef.current?.click()}>
                            <Camera size={18} strokeWidth={2} aria-hidden /> Take photo
                        </button>
                    </div>
                </div>
                <input ref={uploadRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic" hidden onChange={e => void onPick(e.target.files?.[0])} />
                <input ref={cameraRef} type="file" accept="image/*" capture="user" hidden onChange={e => void onPick(e.target.files?.[0])} />
            </div>
            <label className="fl-check">
                <input type="checkbox" checked={consent} onChange={e => { setConsent(e.target.checked); if (!e.target.checked) setConsentSaved(false); }} required />
                <span>I own this photo and agree it can appear on my Rehab360 flyer and profile.</span>
            </label>
            {!consentSaved && consent && photoUrl && (
                <button type="button" className="btn only-desktop-flex" disabled={photoBusy} onClick={() => void saveConsent()}>
                    {photoBusy ? "Saving…" : "Use this photo"}
                </button>
            )}
            {photoBusy && <p className="mk-muted" role="status" style={{ margin: 0 }}>Working on your photo…</p>}
            {photoErr && <p role="alert" className="mk-err">{photoErr}</p>}
        </section>
    );

    const lookCard = (
        <section className="card fl-card" aria-labelledby="fl-look">
            <h2 id="fl-look">{<span className="only-desktop">2 · </span>}Look</h2>
            <div>
                <div className="mk-label" id="fl-size-label">Size</div>
                <PillRow label="Size">
                    {(Object.keys(FLYER_SIZES) as FlyerSize[]).map(s => (
                        <Pill key={s} pressed={size === s} onClick={() => setSize(s)}>{FLYER_SIZES[s].label}</Pill>
                    ))}
                </PillRow>
            </div>
            <fieldset className="fl-templates">
                <legend className="mk-label">Template</legend>
                {FLYER_TEMPLATES.map(t => (
                    <label key={t} className={`fl-template${template === t ? " on" : ""}`}>
                        <input type="radio" name="fl-template" value={t} checked={template === t} onChange={() => setTemplate(t)} className="r-sr-only" />
                        <span className="fl-swatch" style={{ background: TEMPLATE_SWATCH[t] }} aria-hidden />
                        <span>{TEMPLATE_LABEL[t]}</span>
                    </label>
                ))}
            </fieldset>
            <Select label="Headline" value={headline} onChange={e => setHeadline(e.target.value)}>
                {FLYER_HEADLINES.map(h => <option key={h} value={h}>{h}</option>)}
            </Select>
            <p className="mk-help">Headlines come from an approved list so every flyer stays accurate.</p>
        </section>
    );

    const showCard = (
        <section className="card fl-card" aria-labelledby="fl-show">
            <h2 id="fl-show">{<span className="only-desktop">3 · </span>}Show on flyer</h2>
            {([
                ["services", "Services I treat", me.flyer.services.length > 0],
                ["sessionTypes", "Session types (Video, Audio, Chat)", me.flyer.sessionTypes.length > 0],
                ["price", "First consultation price", true],
                ["languages", "Languages", me.flyer.languages.length > 0],
            ] as const).map(([k, label, available]) => (
                <label key={k} className="fl-check">
                    <input type="checkbox" checked={options[k] && available} disabled={!available}
                        onChange={e => setOptions(o => ({ ...o, [k]: e.target.checked }))} />
                    <span>{label}{!available && <span className="mk-muted"> (add to your profile first)</span>}</span>
                </label>
            ))}
            <p className="mk-help">Everything comes from your verified profile. The price is the current first consultation price.</p>
        </section>
    );

    const preview = (
        <div className="fl-preview">
            <div className={`fl-preview-frame fl-${size.toLowerCase()}`}>
                {ready && previewSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={previewSrc} alt={`Flyer preview: ${FLYER_SIZES[size].label}, ${TEMPLATE_LABEL[template]}`}
                        onLoad={() => setPreviewLoading(false)} onError={() => { setPreviewLoading(false); setPreviewErr("Could not show the preview."); }} />
                ) : (
                    <p className="mk-muted fl-preview-empty">Add your photo and tick the box to see your flyer.</p>
                )}
                {previewLoading && <span className="fl-preview-loading" role="status">Updating…</span>}
            </div>
            {previewErr && <p role="alert" className="mk-err">{previewErr}</p>}
        </div>
    );

    const actions = (
        <>
            <button type="button" className="btn" disabled={!ready || busy} onClick={() => void act("share")}>
                <Share2 size={18} strokeWidth={2} aria-hidden /> Share
            </button>
            <button type="button" className="btn btn2" disabled={!ready || busy} onClick={() => void act("whatsapp")}>WhatsApp</button>
            <button type="button" className="btn btn2" disabled={!ready || busy} onClick={() => void act("png")}>
                <Download size={18} strokeWidth={2} aria-hidden /> PNG
            </button>
            {size === "A5" && (
                <button type="button" className="btn btn2" disabled={!ready || busy} onClick={() => void act("pdf")}>
                    <Download size={18} strokeWidth={2} aria-hidden /> PDF
                </button>
            )}
        </>
    );

    return (
        <div className="fl-page">
            {/* Phone: focus header with step progress */}
            <header className="fl-mhead only-phone-flex">
                {step === 1
                    ? <Link href="/pro/marketing" className="fl-back" aria-label="Back to marketing"><ChevronLeft size={22} strokeWidth={2} aria-hidden /></Link>
                    : <button type="button" className="fl-back" aria-label="Previous step" onClick={() => setStep(s => s - 1)}><ChevronLeft size={22} strokeWidth={2} aria-hidden /></button>}
                <div>
                    <h1>Create a flyer</h1>
                    <p className="mk-muted">Step {step} of 3</p>
                </div>
            </header>
            <div className="fl-progress only-phone-flex" role="progressbar" aria-label="Flyer steps" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step}>
                {[1, 2, 3].map(n => <span key={n} className={n <= step ? "on" : ""} />)}
            </div>

            <header className="mk-head only-desktop-flex">
                <div>
                    <h1>Create a flyer</h1>
                    <p className="mk-muted">Live preview. Details come from your verified profile.</p>
                </div>
                <Link href="/pro/marketing" className="btn btn2">Back to marketing</Link>
            </header>

            {/* Phone steps */}
            <div className="only-phone fl-mbody">
                {step === 1 && photoCard}
                {step === 2 && <>{lookCard}{showCard}</>}
                {step === 3 && (
                    <>
                        <h2 className="fl-step-title">Share your flyer</h2>
                        {preview}
                        <div className="fl-actions">{actions}</div>
                        {shareErr && <p role="alert" className="mk-err">{shareErr}</p>}
                        <p className="mk-help">Files are kept for 30 days. If your profile or price changes, make a new flyer.</p>
                    </>
                )}
            </div>
            {step < 3 && (
                <StickyActionBar className="fl-sticky">
                    <button type="button" className="btn" disabled={photoBusy || (step === 1 && (!photoUrl || !consent))}
                        onClick={async () => { if (step === 1 && !(await saveConsent())) return; setStep(s => s + 1); }}>
                        Continue
                    </button>
                </StickyActionBar>
            )}

            {/* Desktop: controls left, live preview right */}
            <div className="only-desktop fl-desk">
                <div className="fl-controls">{photoCard}{lookCard}{showCard}</div>
                <div className="fl-right">
                    {preview}
                    <div className="fl-actions">{actions}</div>
                    {shareErr && <p role="alert" className="mk-err">{shareErr}</p>}
                    <p className="mk-help">Files are kept for 30 days. If your profile or price changes, make a new flyer.</p>
                </div>
            </div>
        </div>
    );
}
