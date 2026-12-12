import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { del, put } from "@vercel/blob";
import { FLYER_HEADLINES, flyerRequestSchema, type FlyerRequest } from "@physio/shared";
import { FlyerError, fetchFlyerData, flyerPdf, renderFlyerPng } from "@/lib/flyer/render";
import { MARKETING_LIVE } from "@/lib/marketing";

export const runtime = "nodejs";

const API_URL = process.env.API_URL ?? "http://localhost:4000";

function fromQuery(q: URLSearchParams): FlyerRequest | null {
    const flag = (k: string) => q.get(k) === "1";
    const parsed = flyerRequestSchema.safeParse({
        size: q.get("size") ?? "SQUARE",
        template: q.get("template") ?? "NAVY",
        headline: q.get("headline") ?? FLYER_HEADLINES[0],
        options: { services: flag("services"), sessionTypes: flag("sessionTypes"), price: flag("price"), languages: flag("languages") },
    });
    return parsed.success ? parsed.data : null;
}

function errorResponse(e: unknown) {
    if (!(e instanceof FlyerError)) console.error("flyer render failed", e);
    if (e instanceof FlyerError) return NextResponse.json({ code: e.code, message: e.message }, { status: e.status });
    return NextResponse.json({ code: "RENDER_FAILED", message: "Could not make the flyer. Please try again." }, { status: 500 });
}

/**
 * Renders a flyer from the caller's verified profile. Used for the live preview
 * and for downloads (format=png|pdf, download=1). The API refuses specialists who
 * are not approved and anyone without photo consent, so nothing renders for them.
 */
export async function GET(req: NextRequest) {
    if (!MARKETING_LIVE) return NextResponse.json({ code: "NOT_AVAILABLE", message: "Not available yet." }, { status: 404 });
    const r = fromQuery(req.nextUrl.searchParams);
    if (!r) return NextResponse.json({ code: "INVALID", message: "Invalid flyer settings" }, { status: 400 });
    const format = req.nextUrl.searchParams.get("format") === "pdf" ? "pdf" : "png";
    if (format === "pdf" && r.size !== "A5") return NextResponse.json({ code: "INVALID", message: "PDF is for the A5 print size" }, { status: 400 });
    try {
        const data = await fetchFlyerData((await cookies()).get("physio_token")?.value);
        const png = await renderFlyerPng(data, r, req.nextUrl.origin);
        const body = format === "pdf" ? await flyerPdf(png) : png;
        const headers: Record<string, string> = {
            "Content-Type": format === "pdf" ? "application/pdf" : "image/png",
            "Cache-Control": "private, no-store",
        };
        if (req.nextUrl.searchParams.get("download") === "1") {
            headers["Content-Disposition"] = `attachment; filename="rehab360-flyer-${data.slug}-${r.size.toLowerCase()}.${format}"`;
        }
        return new NextResponse(new Uint8Array(body), { headers });
    } catch (e) {
        return errorResponse(e);
    }
}

/**
 * Makes the flyer to share: renders it, keeps the files for 30 days in the same
 * storage as profile photos (when storage is configured), records it, and removes
 * this specialist's files older than 30 days.
 */
export async function POST(req: NextRequest) {
    if (!MARKETING_LIVE) return NextResponse.json({ code: "NOT_AVAILABLE", message: "Not available yet." }, { status: 404 });
    const parsed = flyerRequestSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ code: "INVALID", message: "Invalid flyer settings" }, { status: 400 });
    const r = parsed.data;
    const token = (await cookies()).get("physio_token")?.value;
    try {
        const data = await fetchFlyerData(token);
        const png = await renderFlyerPng(data, r, req.nextUrl.origin);
        let pngUrl: string | null = null;
        let pdfUrl: string | null = null;
        if (process.env.BLOB_READ_WRITE_TOKEN) {
            const base = `flyers/${data.slug}-${r.size.toLowerCase()}-${r.template.toLowerCase()}`;
            pngUrl = (await put(`${base}.png`, png, { access: "public", contentType: "image/png", addRandomSuffix: true })).url;
            if (r.size === "A5") {
                pdfUrl = (await put(`${base}.pdf`, await flyerPdf(png), { access: "public", contentType: "application/pdf", addRandomSuffix: true })).url;
            }
        }
        const rec = await fetch(`${API_URL}/api/marketing/me/flyers`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ ...r, profileHash: data.profileHash, pngUrl, pdfUrl }),
        });
        const body = (await rec.json().catch(() => ({}))) as { flyer?: { id: string }; expiredFiles?: string[]; code?: string; message?: string };
        if (!rec.ok) throw new FlyerError(rec.status, body.code ?? "ERROR", body.message ?? "Could not save the flyer.");
        if (body.expiredFiles?.length && process.env.BLOB_READ_WRITE_TOKEN) await del(body.expiredFiles).catch(() => {});
        return NextResponse.json({ id: body.flyer?.id, pngUrl, pdfUrl, slug: data.slug });
    } catch (e) {
        return errorResponse(e);
    }
}
