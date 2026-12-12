import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { REFERRAL_ATTRIBUTION_DAYS, REFERRAL_COOKIE, SLUG_PATTERN, parseReferral } from "@physio/shared";
import { MARKETING_LIVE } from "@/lib/marketing";

const API_URL = process.env.API_URL ?? "http://localhost:4000";

/**
 * Called once by a specialist's public page. Sets the first-party attribution
 * cookie (30 days) and counts the visit, unless this visitor already carries a
 * live cookie for the same specialist (so a refresh is not a new visit).
 */
export async function POST(req: Request): Promise<NextResponse> {
    if (!MARKETING_LIVE) return NextResponse.json({ code: "NOT_AVAILABLE", message: "Not available yet." }, { status: 404 });
    const { slug } = (await req.json().catch(() => ({}))) as { slug?: string };
    if (typeof slug !== "string" || !SLUG_PATTERN.test(slug)) {
        return NextResponse.json({ ok: false }, { status: 400 });
    }
    const jar = await cookies();
    const current = parseReferral(jar.get(REFERRAL_COOKIE)?.value);

    const lookup = await fetch(`${API_URL}/api/marketing/slug/${encodeURIComponent(slug)}`, { cache: "no-store" });
    if (!lookup.ok) return NextResponse.json({ ok: false }, { status: 404 });
    const { profile } = (await lookup.json()) as { profile: { userId: string } };
    if (current?.physioId === profile.userId) return NextResponse.json({ ok: true, counted: false });

    const visit = await fetch(`${API_URL}/api/marketing/visit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug }),
    });
    if (!visit.ok) return NextResponse.json({ ok: false }, { status: 502 });

    const res = NextResponse.json({ ok: true, counted: true });
    res.cookies.set(REFERRAL_COOKIE, `${profile.userId}.${Date.now()}`, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: REFERRAL_ATTRIBUTION_DAYS * 86_400,
    });
    return res;
}
