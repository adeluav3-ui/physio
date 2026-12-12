import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import QRCode from "qrcode";
import { PDFDocument } from "pdf-lib";
import { FLYER_SIZES, type FlyerRequest } from "@physio/shared";
import { FlyerArt, type FlyerContent } from "./art";
import { ROLE_LABELS, bookingLink, bookingLinkLabel, naira, onlineModes } from "@/lib/marketing";

const API_URL = process.env.API_URL ?? "http://localhost:4000";

/** What GET /marketing/me/flyer-data returns: profile fields, price and link only. */
export type FlyerData = {
    name: string;
    discipline: string;
    services: string[];
    sessionTypes: string[];
    languages: string[];
    photoUrl: string | null;
    slug: string;
    firstConsultKobo: number;
    profileHash: string;
};

export class FlyerError extends Error {
    constructor(public status: number, public code: string, message: string) { super(message); }
}

export async function fetchFlyerData(token: string | undefined): Promise<FlyerData> {
    if (!token) throw new FlyerError(401, "UNAUTHORISED", "Please log in again.");
    const res = await fetch(`${API_URL}/api/marketing/me/flyer-data`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
        const b = body as { code?: string; message?: string };
        throw new FlyerError(res.status, b.code ?? "ERROR", b.message ?? "Could not load your profile.");
    }
    return body as FlyerData;
}

let assets: Promise<{ fonts: { name: string; data: Buffer; weight: 400 | 600 | 700; style: "normal" }[]; logo: string }> | null = null;

function loadAssets() {
    assets ??= (async () => {
        const root = process.cwd();
        const font = (f: string) => readFile(path.join(root, "src/assets/fonts", f));
        const [regular, semibold, bold, naira, logo] = await Promise.all([
            font("Figtree-Regular.ttf"), font("Figtree-SemiBold.ttf"), font("Figtree-Bold.ttf"),
            // Figtree has no ₦ glyph: a one-glyph Noto Sans subset fills it in.
            font("NotoSans-Bold-naira.ttf"),
            readFile(path.join(root, "public/brand/logo-horizontal-web.png")),
        ]);
        return {
            fonts: [
                { name: "Figtree", data: regular, weight: 400, style: "normal" },
                { name: "Figtree", data: semibold, weight: 600, style: "normal" },
                { name: "Figtree", data: bold, weight: 700, style: "normal" },
                { name: "Noto Sans", data: naira, weight: 700, style: "normal" },
            ],
            logo: `data:image/png;base64,${logo.toString("base64")}`,
        };
    })();
    return assets;
}

/** Fetches the photo once and inlines it, so the render never depends on a slow remote image. */
async function photoDataUrl(url: string | null, origin: string): Promise<string | null> {
    if (!url) return null;
    try {
        const abs = url.startsWith("/") ? `${origin}${url}` : url;
        const res = await fetch(abs, { signal: AbortSignal.timeout(10_000) });
        if (!res.ok) return null;
        const type = res.headers.get("content-type") ?? "image/jpeg";
        if (!/^image\/(jpeg|png|webp)/.test(type)) return null;
        return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
    } catch {
        return null;
    }
}

async function content(d: FlyerData, origin: string, logo: string): Promise<FlyerContent> {
    const qr = await QRCode.toString(bookingLink(d.slug), { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#022449", light: "#ffffff" } });
    return {
        name: d.name,
        role: ROLE_LABELS[d.discipline] ?? "Specialist",
        services: d.services,
        modes: onlineModes(d.sessionTypes),
        languages: d.languages,
        price: naira(d.firstConsultKobo),
        linkLabel: bookingLinkLabel(d.slug),
        photoSrc: await photoDataUrl(d.photoUrl, origin),
        qrSrc: `data:image/svg+xml;base64,${Buffer.from(qr).toString("base64")}`,
        logoSrc: logo,
    };
}

export async function renderFlyerPng(d: FlyerData, req: FlyerRequest, origin: string): Promise<Buffer> {
    const { fonts, logo } = await loadAssets();
    const c = await content(d, origin, logo);
    const { width, height } = FLYER_SIZES[req.size];
    const img = new ImageResponse(
        <FlyerArt c={c} size={req.size} template={req.template} headline={req.headline} options={req.options} />,
        { width, height, fonts },
    );
    return Buffer.from(await img.arrayBuffer());
}

/** A5 (148 × 210 mm) PDF holding the 300 dpi PNG edge to edge. */
export async function flyerPdf(png: Buffer): Promise<Buffer> {
    const doc = await PDFDocument.create();
    doc.setTitle("Rehab360 flyer");
    doc.setCreator("Rehab360");
    const page = doc.addPage([419.53, 595.28]);
    const image = await doc.embedPng(png);
    page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
    return Buffer.from(await doc.save());
}
