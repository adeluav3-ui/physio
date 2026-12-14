import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { SLUG_PATTERN, RESERVED_SLUGS } from "@physio/shared";
import LandingNav from "@/components/landing-nav";
import SiteFooter from "@/components/site-footer";
import type { PublicProfessional } from "@/app/professionals/page";
import { experienceLabel } from "@/lib/experience";
import { FIRST_CONSULT_PRICE, MARKETING_LIVE, ROLE_LABELS, onlineModes } from "@/lib/marketing";
import { shareMetadata } from "@/lib/site";
import { RefTracker } from "./ref-tracker";

const API_URL = process.env.API_URL ?? "http://localhost:4000";

type Props = { params: Promise<{ slug: string }> };

async function fetchBySlug(raw: string): Promise<{ slug: string; profile: PublicProfessional } | null> {
    const slug = raw.toLowerCase();
    if (!SLUG_PATTERN.test(slug) || RESERVED_SLUGS.has(slug)) return null;
    try {
        const res = await fetch(`${API_URL}/api/marketing/slug/${encodeURIComponent(slug)}`, {
            next: { revalidate: 300 },
            signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) return null;
        return (await res.json()) as { slug: string; profile: PublicProfessional };
    } catch {
        return null;
    }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    if (!MARKETING_LIVE) return {};
    const data = await fetchBySlug((await params).slug);
    if (!data) return { title: "Specialist not found", robots: { index: false } };
    const p = data.profile;
    const role = ROLE_LABELS[p.discipline] ?? "Specialist";
    const title = `${p.user.name}, ${role}`;
    const description = `Book ${p.user.name}, a verified ${role.toLowerCase()}, for an online session on Rehab360.`;
    // The booking link is a short address for sharing; search engines are pointed at
    // the specialist's profile so each specialist has one address in search results.
    const profilePath = `/professionals/${p.userId}`;
    return {
        title,
        description,
        alternates: { canonical: profilePath },
        ...shareMetadata(`${title} | Rehab360`, description, `/${data.slug}`, "profile"),
    };
}

export default async function SpecialistLinkPage({ params }: Props) {
    if (!MARKETING_LIVE) notFound();
    const data = await fetchBySlug((await params).slug);
    if (!data) notFound();
    const p = data.profile;
    const role = ROLE_LABELS[p.discipline] ?? "Specialist";
    const modes = onlineModes(p.sessionTypes ?? []);
    const initials = p.user.name.split(/\s+/).map(w => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
    const bookHref = `/auth/signup?as=patient&next=${encodeURIComponent(`/app/book/${p.userId}`)}`;

    return (
        <div className="lp sl">
            <RefTracker slug={data.slug} />
            <div className="brand-strip" />
            <LandingNav />
            <main className="sl-wrap">
                <section className="card sl-hero">
                    <div className="sl-avatar" aria-hidden="true">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {p.photoUrl ? <img src={p.photoUrl} alt="" /> : initials}
                    </div>
                    <div className="sl-hero-text">
                        <h1>{p.user.name}</h1>
                        <p className="sl-role">{role}</p>
                        <div className="sl-chips">
                            {p.verified && <span className="chip ok sl-verified"><BadgeCheck size={16} strokeWidth={2} aria-hidden /> Licence verified</span>}
                            {p.yearsOfExperience != null && <span className="chip">{experienceLabel(p.yearsOfExperience)}</span>}
                            {modes.map(m => <span key={m} className="chip">{m}</span>)}
                        </div>
                    </div>
                </section>

                <div className="sl-grid">
                    <div className="sl-main">
                        {p.bio && (
                            <section className="card sl-card">
                                <h2>About</h2>
                                <p>{p.bio}</p>
                            </section>
                        )}
                        {p.specialties?.length > 0 && (
                            <section className="card sl-card">
                                <h2>What I treat</h2>
                                <div className="sl-chips">{p.specialties.map(s => <span key={s} className="chip">{s}</span>)}</div>
                            </section>
                        )}
                        {p.languages?.length > 0 && (
                            <section className="card sl-card">
                                <h2>Languages</h2>
                                <p>{p.languages.join(", ")}</p>
                            </section>
                        )}
                    </div>
                    <aside className="card sl-book" aria-label="Book">
                        <div className="sl-price-label">First consultation</div>
                        <div className="sl-price">{FIRST_CONSULT_PRICE}</div>
                        <p className="sl-small">Online by {modes.length ? modes.join(", ").toLowerCase() : "video, audio or chat"}. A service fee is shown before you pay.</p>
                        <Link href={bookHref} className="btn sl-book-btn">Book</Link>
                        <p className="sl-small">Already have an account? <Link href={`/auth/login?next=${encodeURIComponent(`/app/book/${p.userId}`)}`}>Log in to book</Link></p>
                        <p className="sl-small">Not an emergency service. If symptoms are severe or sudden, go to the nearest hospital.</p>
                    </aside>
                </div>
            </main>
            <SiteFooter />
        </div>
    );
}
