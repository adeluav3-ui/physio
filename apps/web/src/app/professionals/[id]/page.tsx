import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { apiFetch, ApiError } from "@/lib/api";
import type { PublicProfessional } from "../page";
import { experienceLabel } from "@/lib/experience";
import { ORGANIZATION_LD, absoluteUrl, breadcrumbLd, jsonLd, shareMetadata } from "@/lib/site";

const DISCIPLINE_LABELS: Record<string, string> = {
    PHYSIOTHERAPY: "Physiotherapy",
    OCCUPATIONAL_THERAPY: "Occupational therapy",
    SPEECH_THERAPY: "Speech therapy",
    PROSTHETICS: "Prosthetics",
    ORTHOTICS: "Orthotics",
};

const ROLE_LABELS: Record<string, string> = {
    PHYSIOTHERAPY: "Physiotherapist",
    OCCUPATIONAL_THERAPY: "Occupational therapist",
    SPEECH_THERAPY: "Speech and language therapist",
    PROSTHETICS: "Prosthetist",
    ORTHOTICS: "Orthotist",
};

const SERVICE_SLUGS: Record<string, string> = {
    PHYSIOTHERAPY: "physiotherapy",
    OCCUPATIONAL_THERAPY: "occupational-therapy",
    SPEECH_THERAPY: "speech-therapy",
    PROSTHETICS: "prosthetics",
    ORTHOTICS: "orthotics",
};

type Props = { params: Promise<{ id: string }> };

async function fetchProfile(id: string): Promise<PublicProfessional | null> {
    try {
        return await apiFetch<PublicProfessional>(`/physios/${id}`);
    } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null;
        throw err;
    }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { id } = await params;
    const p = await fetchProfile(id);
    if (!p) return { title: "Professional not found", robots: { index: false } };
    const discipline = DISCIPLINE_LABELS[p.discipline] ?? p.discipline;
    const role = ROLE_LABELS[p.discipline] ?? discipline;
    const where = p.serviceArea ? ` in ${p.serviceArea}` : " in Nigeria";
    const bits = [
        `${p.user.name} is a verified ${role.toLowerCase()}${where}, available for online sessions on Rehab360.`,
        p.specialties?.length ? `Treats: ${p.specialties.slice(0, 4).join(", ")}.` : "",
        p.bio ?? "",
    ].filter(Boolean).join(" ");
    const description = bits.length > 158 ? `${bits.slice(0, 155).replace(/\s+\S*$/, "")}…` : bits;
    const title = `${p.user.name}, ${role}${where}`;
    const path = `/professionals/${id}`;
    return {
        title,
        description,
        alternates: { canonical: path },
        ...shareMetadata(`${title} | Rehab360`, description, path, "profile"),
    };
}

export default async function PublicProfilePage({ params }: Props) {
    const { id } = await params;
    const p = await fetchProfile(id);
    if (!p) notFound();

    const discipline = DISCIPLINE_LABELS[p.discipline] ?? p.discipline;
    const price = p.rateKobo ? `₦${(p.rateKobo / 100).toLocaleString()}` : "₦[price]";

    const path = `/professionals/${p.userId}`;
    const personLd = {
        "@context": "https://schema.org",
        "@type": "Person",
        "@id": absoluteUrl(`${path}#person`),
        name: p.user.name,
        url: absoluteUrl(path),
        jobTitle: ROLE_LABELS[p.discipline] ?? discipline,
        description: p.bio || undefined,
        knowsAbout: p.specialties?.length ? p.specialties : [discipline],
        knowsLanguage: p.languages?.length ? p.languages : undefined,
        worksFor: { "@id": ORGANIZATION_LD["@id"], "@type": "MedicalOrganization", name: "Rehab360", url: absoluteUrl("/") },
        workLocation: p.serviceArea ? { "@type": "Place", name: p.serviceArea, address: { "@type": "PostalAddress", addressLocality: p.serviceArea, addressCountry: "NG" } } : undefined,
        hasCredential: p.verified ? { "@type": "EducationalOccupationalCredential", credentialCategory: "Professional licence", recognizedBy: { "@type": "Organization", name: "Medical Rehabilitation Therapists (Registration) Board of Nigeria" } } : undefined,
    };
    const serviceSlug = SERVICE_SLUGS[p.discipline];

    return (
        <div style={{ width: "100%", fontFamily: "'Figtree',system-ui,sans-serif", color: "#022449", background: "#f4f8fb" }}>
            <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(personLd)} />
            <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbLd([
                { name: "Home", path: "/" },
                { name: "Find a specialist", path: "/professionals" },
                { name: p.user.name, path },
            ]))} />
            <div style={{ maxWidth: "1160px", margin: "0 auto", padding: "0 24px" }}>
                <header style={{ display: "flex", flexWrap: "wrap" as const, gap: "16px", alignItems: "center", justifyContent: "space-between", padding: "20px 0" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <Link href="/"><img src="/brand/logo-horizontal-web.png" alt="Rehab360" width={720} height={142} style={{ height: "46px", width: "auto", display: "block" }} /></Link>
                    <Link href="/auth/login" className="btn btn2">Log in</Link>
                </header>
                <nav aria-label="Breadcrumb" style={{ font: "400 13px 'Figtree',sans-serif", color: "#4f6478", margin: "0 0 16px" }}>
                    <Link href="/" style={{ color: "#4f6478" }}>Home</Link>{" / "}
                    <Link href="/professionals" style={{ color: "#4f6478" }}>Find a specialist</Link>
                    {serviceSlug && <>{" / "}<Link href={`/services/${serviceSlug}`} style={{ color: "#4f6478" }}>{discipline}</Link></>}
                    {" / "}<span aria-current="page">{p.user.name}</span>
                </nav>

                <div style={{ display: "flex", flexWrap: "wrap" as const, gap: "24px", alignItems: "flex-start", paddingBottom: "64px" }}>
                    {/* Left column */}
                    <div style={{ flex: "999 1 560px", minWidth: 0, display: "grid", gap: "20px" }}>
                        {/* Hero card */}
                        <div className="card" style={{ display: "flex", flexWrap: "wrap" as const, gap: "24px" }}>
                            <div style={{ width: "120px", height: "120px", borderRadius: "50%", background: "#cfe3ee", flexShrink: 0 }}></div>
                            <div style={{ flex: "1 1 300px" }}>
                                <h1 style={{ font: "700 30px 'Figtree',sans-serif", margin: 0 }}>{p.user.name}</h1>
                                <div className="muted" style={{ font: "500 17px 'Figtree',sans-serif", marginTop: "4px" }}>{discipline}</div>
                                <div style={{ display: "flex", flexWrap: "wrap" as const, gap: "8px", marginTop: "12px" }}>
                                    {p.verified && <span className="chip-sm ok">MRTB verified</span>}
                                    {p.yearsOfExperience != null && <span className="chip-sm">{experienceLabel(p.yearsOfExperience)}</span>}
                                    {p.pilotParticipant && (
                                        <span className="chip-sm" style={{ background: "#fff7e6", color: "#b45309", border: "1px solid #fcd34d" }}>
                                            ⭐ Founding Specialist
                                        </span>
                                    )}
                                    {(p.languages ?? []).map(l => <span key={l} className="chip-sm">{l}</span>)}
                                    {(p.sessionTypes ?? []).map(s => <span key={s} className="chip-sm">{s}</span>)}
                                </div>
                                {p.bio && (
                                    <p className="muted" style={{ font: "400 16px/1.55 'Figtree',sans-serif", marginTop: "14px" }}>{p.bio}</p>
                                )}
                            </div>
                        </div>

                        {/* Specialties */}
                        {p.specialties?.length > 0 && (
                            <div className="card">
                                <h2 style={{ font: "700 20px 'Figtree',sans-serif", margin: 0 }}>What I treat</h2>
                                <div style={{ display: "flex", flexWrap: "wrap" as const, gap: "8px", marginTop: "12px" }}>
                                    {p.specialties.map(s => <span key={s} className="chip-sm">{s}</span>)}
                                </div>
                            </div>
                        )}

                        {/* How a session works */}
                        <div className="card">
                            <h2 style={{ font: "700 20px 'Figtree',sans-serif", margin: 0 }}>How a session works</h2>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: "16px", marginTop: "14px" }}>
                                <div>
                                    <div style={{ font: "700 14px 'Figtree',sans-serif", color: "#1b7d0e" }}>1. Book</div>
                                    <p className="muted" style={{ font: "400 15px/1.5 'Figtree',sans-serif", marginTop: "4px" }}>Choose a time and answer a few safety questions.</p>
                                </div>
                                <div>
                                    <div style={{ font: "700 14px 'Figtree',sans-serif", color: "#1b7d0e" }}>2. Meet</div>
                                    <p className="muted" style={{ font: "400 15px/1.5 'Figtree',sans-serif", marginTop: "4px" }}>Join your specialist by video from anywhere.</p>
                                </div>
                                <div>
                                    <div style={{ font: "700 14px 'Figtree',sans-serif", color: "#1b7d0e" }}>3. Follow your plan</div>
                                    <p className="muted" style={{ font: "400 15px/1.5 'Figtree',sans-serif", marginTop: "4px" }}>Get exercises and goals on your phone.</p>
                                </div>
                            </div>
                        </div>

                        {/* MRTB */}
                        <div className="card">
                            <h2 style={{ font: "700 20px 'Figtree',sans-serif", margin: 0 }}>MRTB registration</h2>
                            <p className="muted" style={{ font: "400 15px/1.5 'Figtree',sans-serif", marginTop: "8px" }}>
                                {p.verified
                                    ? "MRTB registration checked by our team. We show the badge only after a manual check."
                                    : "MRTB registration checked by our team on [date]. We show the badge only after a manual check."}
                            </p>
                        </div>
                    </div>

                    {/* Booking sidebar */}
                    <aside style={{ flex: "1 1 320px", minWidth: 0 }}>
                        <div className="card" style={{ display: "grid", gap: "14px" }}>
                            <div style={{ font: "700 24px 'Figtree',sans-serif" }}>
                                {price} <span className="muted" style={{ font: "400 15px 'Figtree',sans-serif" }}>per session</span>
                            </div>
                            <div>
                                <div style={{ font: "600 14px 'Figtree',sans-serif", marginBottom: "8px" }}>Session type</div>
                                <div style={{ display: "flex", gap: "8px" }}>
                                    {(p.sessionTypes?.length ? p.sessionTypes : ["Video"]).map((s, i) => (
                                        <span key={s} className={`slot${i === 0 ? " on" : ""}`}>{s}</span>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <div style={{ font: "600 14px 'Figtree',sans-serif", marginBottom: "8px" }}>Next open times</div>
                                <div style={{ display: "flex", flexWrap: "wrap" as const, gap: "8px" }}>
                                    <span className="slot">Tue 10:00</span>
                                    <span className="slot">Tue 11:00</span>
                                    <span className="slot">Wed 9:00</span>
                                    <span className="slot">Wed 3:00 pm</span>
                                </div>
                            </div>
                            <Link href={`/auth/signup?as=patient&next=/app/book/${p.userId}`} className="btn" style={{ textAlign: "center" }}>Book a session</Link>
                            <p className="muted" style={{ font: "400 13px/1.5 'Figtree',sans-serif" }}>Not an emergency service. If symptoms are severe or sudden, go to the nearest hospital.</p>
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
}
