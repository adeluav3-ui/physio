import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "next/link";
import LandingNav from "@/components/landing-nav";
import { ORGANIZATION_LD, SITE_DESCRIPTION, SITE_TITLE, WEBSITE_LD, faqLd, jsonLd, shareMetadata } from "@/lib/site";
import SiteFooter from "@/components/site-footer";
import { getLandingFocus, type LandingFocus } from "@/lib/landing-config";
import { COMMISSION_BPS, PILOT_COMMISSION_BPS } from "@physio/shared";
import { ChevronDown } from "lucide-react";

/** Specialist waitlist: the pilot WhatsApp group. There is no patient waitlist. */
const PILOT_WHATSAPP_URL = process.env.NEXT_PUBLIC_PILOT_WHATSAPP_URL ?? "";

export const metadata: Metadata = {
    // The root layout supplies the default title, description and share image.
    alternates: { canonical: "/" },
    ...shareMetadata(SITE_TITLE, SITE_DESCRIPTION, "/"),
};

/**
 * Every answer only restates what the Terms of Use and Privacy Policy already say.
 * Keep it that way: change the legal pages first, then these.
 */
const FAQS = [
    { q: "Is this for emergencies?",       a: "No. Rehab360 is not an emergency service. In an emergency, for example stroke symptoms, chest pain, difficulty breathing or serious injury, go to the nearest hospital emergency department." },
    { q: "Is this safe for my condition?", a: "Online care has limits. A specialist cannot examine you hands-on, and may tell you that you need to be seen in person. If our intake questions show an urgent red flag, we will tell you to go to hospital." },
    { q: "Are the specialists licensed?",  a: "Specialists must hold a valid licence and be verified by us before they can take patients. We check licence numbers against the regulator's register, but you should still use your own judgement." },
    { q: "How do I pay?",                  a: "You pay in full before the session, through Paystack. The session price and a separate service fee are shown before you pay. We do not store your card details." },
    { q: "Can I cancel?",                  a: "More than 24 hours before the session: full refund, including the service fee. Between 6 and 24 hours before: 50% of the session price back; the service fee is not refunded. Less than 6 hours before, or if you do not attend: no refund. If the specialist cancels or does not attend: full refund." },
    { q: "Who can see my records?",        a: "Your specialist, to provide your care. Rehab360 staff see only what they need, and every access to a patient record is logged. Video and audio sessions are not recorded by us." },
    { q: "What is the pilot?",             a: "The pilot runs from 1 December 2026 for up to 3 months. During the pilot, features, prices and rules may change, and we will tell you before they do." },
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
                        <span className="chip ok lp-pilot-chip">● Pilot currently live</span>
                        <h1 className="lp-h1">
                            Rehabilitation care,{" "}
                            <span className="lp-h1-accent">online, from people you can trust.</span>
                        </h1>
                        <p className="muted lp-lead">
                            See a licensed physiotherapist, occupational therapist or speech therapist by video,
                            audio or chat, then follow your exercises on your phone.
                        </p>
                        <div className="lp-cta-row">
                            <Link className="btn" href="/professionals">Find a specialist</Link>
                            <a className="btn btn2" href="#specialists">I am a specialist</a>
                        </div>
                        <p className="muted lp-login">
                            Already a member? <Link href="/auth/login">Log in</Link>
                        </p>
                    </div>
                    <div className="lp-hero-aside">
                        <div className="card lp-sample" role="group" aria-label="Example of a specialist card">
                            <div className="lp-sample-avatar" aria-hidden="true">PT</div>
                            <div className="lp-sample-text">
                                <div className="lp-sample-name">Your physiotherapist</div>
                                <div className="muted lp-sample-meta">Licence verified · Video, audio or chat</div>
                            </div>
                            <span className="chip lp-sample-chip">Example</span>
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
                    <>The specialist waitlist is open for the pilot.{" "}
                        <a href="#specialists">Join →</a></>
                ) : (
                    <>Licensed rehab specialists are taking sessions now.{" "}
                        <Link href="/auth/signup?as=patient">Book your first session →</Link></>
                )}
            </p>
        </div>
    );
}

function HowItWorksSection() {
    return (
        <section id="how" className="lp-section">
            <h2 className="lp-h2">How it works</h2>
            <ol className="lp-steps">
                {[
                    { n: "1", title: "Tell us what is wrong", desc: "Answer a few short questions. We check for red flags and match you with a verified specialist." },
                    { n: "2", title: "Book a time",           desc: "Pick a slot that suits you and pay securely online. See the specialist's profile before you pay." },
                    { n: "3", title: "Meet online and get a plan", desc: "Video, audio or chat, then exercises, goals and reminders on your phone." },
                ].map(s => (
                    <li key={s.n} className="card lp-step">
                        <span className="lp-step-n" aria-hidden="true">{s.n}</span>
                        <div>
                            <h3 className="lp-step-title">{s.title}</h3>
                            <p className="muted lp-step-desc">{s.desc}</p>
                        </div>
                    </li>
                ))}
            </ol>
        </section>
    );
}

function DisciplinesSection() {
    return (
        <section id="services" className="lp-section">
            <h2 className="lp-h2">What we treat</h2>
            <div className="lp-disciplines">
                {DISCIPLINES.map(d => (
                    <Link key={d.key} href={`/services/${d.slug}`} className="card lp-discipline">
                        <div className="lp-discipline-head">
                            <h3 className="lp-discipline-title">{d.label}</h3>
                            {BY_ENQUIRY.has(d.slug) && <span className="chip lp-enquiry">By enquiry</span>}
                        </div>
                        <p className="muted lp-discipline-desc">{d.desc}</p>
                        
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
        <section id="specialists" className="lp-section lp-wl-wrap">
            <div className="lp-wl">
                <h2 className="lp-wl-h2">Are you a rehab specialist?</h2>
                <p className="lp-wl-lead">Join the specialist waitlist and help shape Rehab360 in its pilot.</p>
                <ul className="lp-wl-benefits">
                    {FOUNDING_BENEFITS.map(b => (
                        <li key={b.title}>
                            <span className="lp-tick" aria-hidden="true">✓</span>
                            <span><b>{b.title}.</b> {b.desc}</span>
                        </li>
                    ))}
                </ul>
                {PILOT_WHATSAPP_URL ? (
                    <a className="lp-wl-btn" href={PILOT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                        Join the waitlist
                    </a>
                ) : (
                    <Link className="lp-wl-btn" href="/auth/signup?as=pro">Join the waitlist</Link>
                )}
                <p className="lp-wl-small">
                    You must hold a valid licence, which we verify before you take patients.
                    Ready to set up your profile? <Link href="/auth/signup?as=pro">Apply now</Link> · <Link href="/auth/login">Log in</Link>
                </p>
            </div>
        </section>
    );
}

function FaqSection() {
    return (
        <section id="faq" className="lp-section lp-faq-wrap">
            <h2 className="lp-h2">Questions</h2>
            <div className="lp-faqs">
                {FAQS.map((f, i) => (
                    <details key={f.q} className="lp-faq" open={i === 0}>
                        <summary>
                            <h3 className="lp-faq-q">{f.q}</h3>
                            <ChevronDown className="lp-faq-icon" size={20} strokeWidth={2} aria-hidden />
                        </summary>
                        <p className="muted lp-faq-a">{f.a}</p>
                    </details>
                ))}
            </div>
            <p className="muted lp-faq-more">
                Full details are in our <Link href="/legal/terms">Terms of Use</Link> and <Link href="/legal/privacy">Privacy Policy</Link>.
            </p>
        </section>
    );
}
