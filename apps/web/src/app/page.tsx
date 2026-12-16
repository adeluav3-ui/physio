import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "next/link";
import LandingNav from "@/components/landing-nav";
import { AppModeGuard } from "@/components/app-mode-guard";
import { ORGANIZATION_LD, SITE_DESCRIPTION, SITE_TITLE, WEBSITE_LD, faqLd, jsonLd, shareMetadata } from "@/lib/site";
import SiteFooter from "@/components/site-footer";
import { getLandingFocus, type LandingFocus } from "@/lib/landing-config";
import { COMMISSION_BPS, FOLLOW_UP_PRICE_KOBO, PILOT_COMMISSION_BPS } from "@physio/shared";

export const metadata: Metadata = {
    // The root layout supplies the default title, description and share image.
    alternates: { canonical: "/" },
    ...shareMetadata(SITE_TITLE, SITE_DESCRIPTION, "/"),
};

const FAQS = [
    { q: "Is this for emergencies?",        a: "No. If you have severe pain, chest pain, trouble breathing, sudden weakness or loss of feeling, go to your nearest hospital or call 112." },
    { q: "Are the specialists licensed?",   a: "Every professional is verified against their registration body before they appear on the platform. We also check the MRTB register for physiotherapists." },
    { q: "Who can see my health records?",  a: "Only you and the specialist you book. Every access to a clinical record is logged under our audit system." },
    { q: "What is the pilot?",              a: "The December 2026 – March 2027 pilot runs with up to 200 sessions at reduced fees. It is Rehab360's first live deployment in Nigeria." },
    { q: "How do I pay?",                   a: "Sessions are paid by card or wallet through Paystack — a PCI-compliant Nigerian payment processor. We never store your card details." },
];

const DISCIPLINES = [
    { key: "PHYSIO",      slug: "physiotherapy",        label: "Physiotherapy",       desc: "Pain, injury, movement and recovery after surgery." },
    { key: "OT",          slug: "occupational-therapy", label: "Occupational therapy", desc: "Daily tasks, work, play and living independently." },
    { key: "SPEECH",      slug: "speech-therapy",       label: "Speech therapy",       desc: "Speaking, understanding, voice and swallowing." },
    { key: "PROSTHETIST", slug: "prosthetics",          label: "Prosthetics",          desc: "Online advice on artificial limbs. Fittings are not part of the pilot." },
    { key: "ORTHOTIST",   slug: "orthotics",            label: "Orthotics",            desc: "Online advice on braces, supports and inserts." },
] as const;

const FOUNDING_BENEFITS = [
    { title: "Reduced commission, for life", desc: `${PILOT_COMMISSION_BPS / 100}% platform commission during the pilot (standard ${COMMISSION_BPS / 100}%). Founding Specialists keep a permanently reduced rate after launch.` },
    { title: "Founding Specialist badge", desc: "Permanently displayed on your public profile — visible to every patient who finds you on Rehab360." },
    { title: "Early access to features", desc: "Shape the platform. Your feedback directly influences what we build next." },
    { title: "Dedicated onboarding support", desc: "Personal setup call, orientation walkthrough and direct WhatsApp support line." },
];

/** Not booked online at launch: handled by direct enquiry. */
const BY_ENQUIRY = new Set<string>(["prosthetics", "orthotics"]);

type SectionKey = "how" | "services" | "specialists" | "faq";

/**
 * Section order for each focus. Every section always renders (so the indexed
 * content is identical in every mode); only the order changes.
 */
const SECTION_ORDER: Record<LandingFocus, SectionKey[]> = {
    specialists: ["specialists", "how", "services", "faq"],
    patients: ["how", "services", "specialists", "faq"],
    balanced: ["how", "services", "specialists", "faq"],
};

const SECTIONS: Record<SectionKey, () => React.ReactElement> = {
    how: HowItWorksSection,
    services: DisciplinesSection,
    specialists: FoundingSpecialistSection,
    faq: FaqSection,
};

export default async function LandingPage() {
    const focus = await getLandingFocus();
    return (
        <div className="lp">

            {/* Invisible: inside the installed app, go to the app instead of the website. */}
            <AppModeGuard />
            <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ORGANIZATION_LD)} />
            <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(WEBSITE_LD)} />
            <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqLd(FAQS))} />

            {/* 5 px brand strip */}
            <div className="brand-strip" />

            <AnnouncementBar focus={focus} />

            <LandingNav focus={focus} />

            <div className="lp-wrap">

                {/* ── Hero ─────────────────────────────────────────────── */}
                <section className="lp-hero">
                    <div className="lp-hero-text">
                        <span className="chip ok lp-pilot-chip">
                            ● Pilot currently live
                        </span>
                        <h1 className="lp-h1">
                            Rehabilitation care,{" "}
                            <span className="lp-h1-accent">online, from people you can trust.</span>
                        </h1>
                        <p className="muted lp-lead">
                            Talk to a licensed physiotherapist, occupational therapist or speech therapist by video,
                            audio or chat, then follow your personalised plan at home. Prosthetics and orthotics are
                            available by enquiry.
                        </p>
                        <AudienceCards focus={focus} />
                        <p className="muted lp-login">
                            Already a member? <Link href="/auth/login">Log in</Link>
                        </p>
                    </div>
                    <div className="lp-hero-aside">
                        <div className="card lp-hero-card" role="group" aria-label="Example of a patient plan">
                            <span className="chip lp-example">Example patient plan</span>
                            <div className="lp-pro">
                                <div className="lp-avatar" aria-hidden="true">
                                    {/* Stethoscope (Lucide-style) in place of a photo */}
                                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M11 2v2" /><path d="M5 2v2" /><path d="M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1" />
                                        <path d="M8 15a6 6 0 0 0 12 0v-3" /><circle cx="20" cy="10" r="2" />
                                    </svg>
                                </div>
                                <div>
                                    <div className="lp-pro-name">Your physiotherapist</div>
                                    <div className="muted lp-pro-meta">
                                        MRTB verified · Founding Specialist
                                    </div>
                                </div>
                            </div>
                            <div className="lp-plan">
                                <div className="lp-plan-title">Your plan for today</div>
                                <div className="lp-plan-row lp-first">
                                    <span>Shoulder mobility</span><span className="muted">3 sets</span>
                                </div>
                                <div className="lp-plan-row">
                                    <span>Wall slides</span><span className="muted">10 reps</span>
                                </div>
                                <div className="lp-progress" aria-hidden="true"><div className="lp-progress-bar" /></div>
                                <div className="muted lp-progress-text">3 of 5 sessions done this week</div>
                            </div>
                            <div className="lp-hero-chips">
                                <span className="lp-pill">Video, audio or chat</span>
                                <span className="lp-pill">Messages with your specialist</span>
                            </div>
                        </div>
                    </div>
                </section>
            </div>

            <TrustStrip />

            {SECTION_ORDER[focus].map(key => {
                const Section = SECTIONS[key];
                return (
                    <Fragment key={key}>
                        <Section />
                        {/* The teaser always follows the disciplines, whatever the order. */}
                        {key === "services" && <HomeProgrammeTeaser />}
                    </Fragment>
                );
            })}

            <SiteFooter />
        </div>
    );
}

/** Three reassurance points under the hero. Plain spans, not headings. */
function TrustStrip() {
    const ico = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
    return (
        <div className="lp-trust">
            <div className="lp-wrap lp-trust-row">
                <span className="lp-trust-item">
                    <svg {...ico}><path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z" /><path d="M9 12l2 2 4-4" /></svg>
                    Every specialist verified before going live
                </span>
                <span className="lp-trust-item">
                    <svg {...ico}><rect x="2" y="5" width="20" height="14" rx="2" /><line x1="2" y1="10" x2="22" y2="10" /></svg>
                    Secure payments through Paystack
                </span>
                <span className="lp-trust-item">
                    <svg {...ico}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
                    Only you and your specialist see your records
                </span>
            </div>
        </div>
    );
}

/** Slim bar above the nav; its message follows the focus. Hidden in "balanced". */
function AnnouncementBar({ focus }: { focus: LandingFocus }) {
    if (focus === "balanced") return null;
    return (
        <div className="lp-announce">
            <p className="lp-announce-text">
                {focus === "specialists" ? (
                    <>Founding Specialist applications are open for the pilot.{" "}
                        <Link href="/auth/signup?as=pro">Apply →</Link></>
                ) : (
                    <>Licensed rehab specialists are taking sessions now.{" "}
                        <Link href="/auth/signup?as=patient">Book your first session →</Link></>
                )}
            </p>
        </div>
    );
}

/** "₦5,000" from the platform constant (kobo → naira). */
const FOLLOW_UP_PRICE = `₦${(FOLLOW_UP_PRICE_KOBO / 100).toLocaleString("en-NG")}`;

/** The two audiences, side by side. The focused one gets the filled button. */
function AudienceCards({ focus }: { focus: LandingFocus }) {
    const primary = (audience: "patients" | "specialists") => focus === "balanced" || focus === audience;
    return (
        <div className="lp-audiences">
            <div className={`lp-audience${focus === "patients" ? " lp-audience-focus" : ""}`}>
                <div className="lp-audience-head">
                    <svg className="lp-audience-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
                    </svg>
                    <p className="lp-audience-title">I need rehab care</p>
                </div>
                <p className="muted lp-audience-text">See a licensed specialist by video, audio or chat, then follow your plan at home.</p>
                <p className="lp-audience-hl">Follow-up sessions from {FOLLOW_UP_PRICE}</p>
                <Link className={primary("patients") ? "btn" : "btn btn2"} href="/auth/signup?as=patient">Book a session</Link>
            </div>
            <div className={`lp-audience${focus === "specialists" ? " lp-audience-focus" : ""}`}>
                <div className="lp-audience-head">
                    <svg className="lp-audience-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 2l3 6 6.5 1-4.7 4.6 1.1 6.4L12 17l-5.9 3 1.1-6.4L2.5 9l6.5-1z" />
                    </svg>
                    <p className="lp-audience-title">I&apos;m a rehab specialist</p>
                </div>
                <p className="muted lp-audience-text">Join as a Founding Specialist and build your online practice from day one.</p>
                <p className="lp-audience-hl">Reduced commission, for life</p>
                <a className={primary("specialists") ? "btn" : "btn btn2"} href="#specialists">Apply as a Founding Specialist</a>
            </div>
        </div>
    );
}

function HowItWorksSection() {
    return (
        <section id="how" className="lp-band">
            <div className="lp-section">
                <h2 className="lp-h2">How it works for patients</h2>
                <div className="lp-steps">
                    {[
                        { n: "1", title: "Tell us what is wrong", desc: "A short questionnaire checks for red flags and routes you to the right kind of specialist." },
                        { n: "2", title: "Book your specialist",   desc: "Choose from verified, licensed professionals. See their profile before you pay." },
                        { n: "3", title: "Your session",           desc: "By video, audio or chat, whichever suits your data and your day. Your specialist assesses you and designs a plan." },
                        { n: "4", title: "Follow your plan",       desc: "Exercises, goals and reminders on your phone, with direct messaging when you are unsure." },
                    ].map(s => (
                        <div key={s.n} className="card lp-step">
                            <div className="lp-step-n">{s.n}</div>
                            <h3 className="lp-step-title">{s.title}</h3>
                            <p className="muted lp-step-desc">{s.desc}</p>
                        </div>
                    ))}
                </div>
                <div className="lp-center">
                    <Link className="lp-text-link" href="/auth/signup">Create a free account →</Link>
                </div>
            </div>
        </section>
    );
}

function DisciplinesSection() {
    return (
        <section id="services" className="lp-section">
            <h2 className="lp-h2">Five rehabilitation disciplines, one platform</h2>
            <div className="lp-disciplines">
                {DISCIPLINES.map(d => (
                    <Link key={d.key} href={`/services/${d.slug}`} className="card lp-discipline">
                        <div className="lp-discipline-head">
                            <h3 className="lp-discipline-title">{d.label}</h3>
                            {BY_ENQUIRY.has(d.slug) && <span className="chip lp-enquiry">By enquiry</span>}
                        </div>
                        <p className="muted lp-discipline-desc">{d.desc}</p>
                        <span className="lp-discipline-more">Learn more →</span>
                    </Link>
                ))}
            </div>
        </section>
    );
}

/**
 * Coming-soon teaser. Deliberately not a heading (keeps the H1 > H2 > H3
 * outline intact), not in the nav, sitemap or JSON-LD.
 */
function HomeProgrammeTeaser() {
    return (
        <aside className="lp-section lp-teaser-wrap" aria-label="Coming soon">
            <div className="lp-teaser">
                <div className="lp-teaser-icon" aria-hidden="true">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
                    </svg>
                </div>
                <div className="lp-teaser-body">
                    <span className="chip lp-soon">Coming soon</span>
                    <p className="lp-teaser-title">Rehab360 Home Programme</p>
                    <p className="muted lp-teaser-text">A new way to stay on track with your rehabilitation at home.</p>
                </div>
            </div>
        </aside>
    );
}

function FoundingSpecialistSection() {
    return (
        <section id="specialists" className="lp-navy">
            <div className="lp-section lp-section-tall">
                <div className="lp-fs">
                    <div className="lp-fs-text">
                        <span className="lp-fs-badge">
                            Founding Specialist Programme
                        </span>
                        <h2 className="lp-h2 lp-fs-h2">
                            Build your online practice from day one.
                        </h2>
                        <p className="lp-fs-lead">
                            We are accepting licensed rehabilitation specialists for our pilot. Founding Specialists
                            keep their badge and a reduced commission permanently. Pilot pricing for patients ends at
                            full launch.
                        </p>
                        <div className="lp-benefits">
                            {FOUNDING_BENEFITS.map(b => (
                                <div key={b.title} className="lp-benefit">
                                    <span className="lp-tick">✓</span>
                                    <div>
                                        <div className="lp-benefit-title">{b.title}</div>
                                        <div className="lp-benefit-desc">{b.desc}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    {/* Direct signup CTA */}
                    <div className="lp-fs-aside">
                        <div className="lp-fs-card">
                            <div className="lp-fs-card-title">Ready to join the pilot?</div>
                            <p className="lp-fs-card-text">
                                Apply now. It takes about 10 minutes. We verify your MRTB registration before you go live.
                            </p>
                            <Link href="/auth/signup?as=pro" className="lp-fs-apply">
                                Apply as a Founding Specialist
                            </Link>
                            <p className="lp-fs-login">
                                You must hold a valid MRTB registration. Already applied?{" "}
                                <Link href="/auth/login">Log in</Link>
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

function FaqSection() {
    return (
        <section id="faq" className="lp-section">
            <h2 className="lp-h2">Questions people ask</h2>
            <div className="lp-faqs">
                {FAQS.map(f => (
                    <div key={f.q} className="card lp-faq">
                        <h3 className="lp-faq-q">{f.q}</h3>
                        <p className="muted lp-faq-a">{f.a}</p>
                    </div>
                ))}
            </div>
        </section>
    );
}
