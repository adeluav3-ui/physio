import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import LandingNav from "@/components/landing-nav";
import SiteFooter from "@/components/site-footer";
import { SERVICES, serviceBySlug } from "@/lib/services";
import { fetchPublicPros } from "@/lib/public-api";
import { experienceLabel } from "@/lib/experience";
import { ORGANIZATION_LD, absoluteUrl, breadcrumbLd, faqLd, jsonLd, shareMetadata } from "@/lib/site";

export const dynamicParams = false;
export const revalidate = 600;

export function generateStaticParams() {
    return SERVICES.map(s => ({ slug: s.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const s = serviceBySlug((await params).slug);
    if (!s) return {};
    const path = `/services/${s.slug}`;
    return {
        title: s.title,
        description: s.description,
        alternates: { canonical: path },
        ...shareMetadata(`${s.title} | Rehab360`, s.description, path, "website", {
            url: `${path}/opengraph-image`,
            width: 1200,
            height: 630,
            alt: `${s.name} online with Rehab360`,
        }),
    };
}

const NAVY = "#022449";
const GREEN = "#1b7d0e";
const F = "'Figtree',system-ui,sans-serif";

export default async function ServicePage({ params }: Props) {
    const s = serviceBySlug((await params).slug);
    if (!s) notFound();
    const pros = (await fetchPublicPros(s.discipline)).slice(0, 6);
    const path = `/services/${s.slug}`;
    const others = SERVICES.filter(o => o.slug !== s.slug);

    const pageLd = {
        "@context": "https://schema.org",
        "@type": "MedicalWebPage",
        name: s.title,
        description: s.description,
        url: absoluteUrl(path),
        inLanguage: "en-NG",
        about: { "@type": "MedicalTherapy", name: s.name },
        audience: { "@type": "PeopleAudience", geographicArea: { "@type": "Country", name: "Nigeria" } },
        publisher: { "@id": ORGANIZATION_LD["@id"] },
        mainEntity: {
            "@type": "Service",
            name: s.title,
            serviceType: s.name,
            provider: { "@id": ORGANIZATION_LD["@id"] },
            areaServed: { "@type": "Country", name: "Nigeria" },
            availableChannel: { "@type": "ServiceChannel", serviceUrl: absoluteUrl(`/auth/signup?as=patient`), name: "Online video, audio or chat session" },
        },
    };

    return (
        <div style={{ width: "100%", fontFamily: F, color: NAVY, background: "#f4f8fb" }}>
            <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(pageLd)} />
            <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqLd(s.faqs))} />
            <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbLd([
                { name: "Home", path: "/" },
                { name: "Services", path: "/services" },
                { name: s.name, path },
            ]))} />
            <div className="brand-strip" />
            <LandingNav />

            <main>
                <div style={{ maxWidth: "1160px", margin: "0 auto", padding: "0 24px" }}>
                    <nav aria-label="Breadcrumb" style={{ font: `400 13px ${F}`, color: "#4f6478", paddingTop: "20px" }}>
                        <Link href="/" style={{ color: "#4f6478" }}>Home</Link>{" / "}
                        <Link href="/services" style={{ color: "#4f6478" }}>Services</Link>{" / "}
                        <span aria-current="page">{s.name}</span>
                    </nav>

                    <section style={{ padding: "28px 0 48px", maxWidth: "780px" }}>
                        <h1 style={{ font: `700 clamp(30px, 7vw, 44px)/1.12 ${F}`, letterSpacing: "-0.02em", margin: 0 }}>{s.headline}</h1>
                        <p style={{ font: `400 18px/1.6 ${F}`, color: "#4f6478", marginTop: "18px" }}>{s.intro}</p>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginTop: "26px" }}>
                            <Link className="btn" href="/auth/signup?as=patient">Book a {s.specialist}</Link>
                            <Link className="btn btn2" href={`/professionals?discipline=${s.discipline}`}>See our {s.specialists}</Link>
                        </div>
                        <p style={{ font: `400 13px ${F}`, color: "#4f6478", marginTop: "12px" }}>
                            Licensed and verified specialists · Video, audio or chat · Free to sign up
                        </p>
                    </section>
                </div>

                <section style={{ background: "#fff", borderTop: "1px solid #d9e3ec", borderBottom: "1px solid #d9e3ec" }}>
                    <div style={{ maxWidth: "1160px", margin: "0 auto", padding: "56px 24px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "40px" }}>
                        <div>
                            <h2 style={{ font: `700 26px ${F}`, margin: 0 }}>What {s.name.toLowerCase()} can help with</h2>
                            <ul style={{ margin: "18px 0 0", padding: 0, listStyle: "none", display: "grid", gap: "10px" }}>
                                {s.helpsWith.map(h => (
                                    <li key={h} style={{ display: "flex", gap: "10px", font: `400 16px/1.5 ${F}` }}>
                                        <span aria-hidden="true" style={{ color: GREEN, fontWeight: 700 }}>✓</span>{h}
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div>
                            <h2 style={{ font: `700 26px ${F}`, margin: 0 }}>What happens in an online session</h2>
                            <ul style={{ margin: "18px 0 0", padding: 0, listStyle: "none", display: "grid", gap: "10px" }}>
                                {s.online.map(h => (
                                    <li key={h} style={{ display: "flex", gap: "10px", font: `400 16px/1.5 ${F}` }}>
                                        <span aria-hidden="true" style={{ color: GREEN, fontWeight: 700 }}>✓</span>{h}
                                    </li>
                                ))}
                            </ul>
                            <div style={{ marginTop: "20px", padding: "14px 16px", borderRadius: "12px", background: "#f4f8fb", border: "1px solid #d9e3ec" }}>
                                <h3 style={{ font: `700 15px ${F}`, margin: 0 }}>When you need to be seen in person</h3>
                                <p style={{ font: `400 15px/1.5 ${F}`, color: "#4f6478", margin: "6px 0 0" }}>{s.inPerson}</p>
                            </div>
                        </div>
                    </div>
                </section>

                <section style={{ maxWidth: "1160px", margin: "0 auto", padding: "56px 24px" }}>
                    <h2 style={{ font: `700 26px ${F}`, margin: 0 }}>How it works</h2>
                    <ol style={{ listStyle: "none", padding: 0, margin: "22px 0 0", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px" }}>
                        {[
                            ["Tell us what is wrong", "A short questionnaire checks for warning signs and points you to the right specialist."],
                            [`Choose your ${s.specialist}`, "Every specialist is licensed and verified. See their profile and experience before you book."],
                            ["Have your session", "By video, audio or chat, from home, at a time that suits you."],
                            ["Follow your plan", "Exercises and advice on your phone, with messaging when you need help."],
                        ].map(([t, d], i) => (
                            <li key={t} className="card" style={{ padding: "20px" }}>
                                <div style={{ font: `700 14px ${F}`, color: GREEN }}>{i + 1}</div>
                                <h3 style={{ font: `700 17px ${F}`, margin: "6px 0 0" }}>{t}</h3>
                                <p style={{ font: `400 15px/1.5 ${F}`, color: "#4f6478", margin: "6px 0 0" }}>{d}</p>
                            </li>
                        ))}
                    </ol>
                </section>

                {pros.length > 0 && (
                    <section style={{ maxWidth: "1160px", margin: "0 auto", padding: "0 24px 56px" }}>
                        <h2 style={{ font: `700 26px ${F}`, margin: 0 }}>Our {s.specialists}</h2>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "16px", marginTop: "20px" }}>
                            {pros.map(p => (
                                <Link key={p.userId} href={`/professionals/${p.userId}`} className="card" style={{ padding: "18px", textDecoration: "none", color: NAVY }}>
                                    <div style={{ font: `700 17px ${F}` }}>{p.user.name}</div>
                                    <div style={{ font: `400 14px ${F}`, color: "#4f6478", marginTop: "4px" }}>
                                        {[s.name, p.yearsOfExperience != null ? experienceLabel(p.yearsOfExperience) : null, p.serviceArea].filter(Boolean).join(" · ")}
                                    </div>
                                    {p.specialties?.length > 0 && (
                                        <div style={{ font: `400 13px ${F}`, color: "#4f6478", marginTop: "8px" }}>{p.specialties.slice(0, 3).join(", ")}</div>
                                    )}
                                    <div style={{ font: `600 14px ${F}`, color: GREEN, marginTop: "10px" }}>View profile →</div>
                                </Link>
                            ))}
                        </div>
                    </section>
                )}

                <section style={{ maxWidth: "1160px", margin: "0 auto", padding: "0 24px 56px" }}>
                    <h2 style={{ font: `700 26px ${F}`, margin: 0 }}>Questions about {s.name.toLowerCase()}</h2>
                    <div style={{ display: "grid", gap: "12px", marginTop: "20px", maxWidth: "780px" }}>
                        {s.faqs.map(f => (
                            <div key={f.q} className="card" style={{ padding: "18px 20px" }}>
                                <h3 style={{ font: `600 17px ${F}`, margin: 0 }}>{f.q}</h3>
                                <p style={{ font: `400 15px/1.55 ${F}`, color: "#4f6478", margin: "6px 0 0" }}>{f.a}</p>
                            </div>
                        ))}
                    </div>
                </section>

                <section style={{ background: NAVY, color: "#fff" }}>
                    <div style={{ maxWidth: "1160px", margin: "0 auto", padding: "48px 24px", display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "center", justifyContent: "space-between" }}>
                        <div style={{ flex: "1 1 420px" }}>
                            <h2 style={{ font: `700 28px ${F}`, margin: 0 }}>Ready to see a {s.specialist}?</h2>
                            <p style={{ font: `400 16px/1.5 ${F}`, color: "#c9d9ec", margin: "8px 0 0" }}>Create a free account and book a session from home.</p>
                        </div>
                        <Link href="/auth/signup?as=patient" style={{ padding: "14px 24px", borderRadius: "12px", background: GREEN, color: "#fff", font: `600 16px ${F}`, textDecoration: "none" }}>
                            Book a session
                        </Link>
                    </div>
                </section>

                <section style={{ maxWidth: "1160px", margin: "0 auto", padding: "48px 24px" }}>
                    <h2 style={{ font: `700 20px ${F}`, margin: 0 }}>Other services</h2>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "14px" }}>
                        {others.map(o => (
                            <Link key={o.slug} href={`/services/${o.slug}`} className="btn btn2" style={{ minHeight: "40px", padding: "0 16px" }}>{o.title}</Link>
                        ))}
                    </div>
                </section>
            </main>

            <SiteFooter />
        </div>
    );
}
