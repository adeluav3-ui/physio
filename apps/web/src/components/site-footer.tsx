import Link from "next/link";

// Public site footer (landing page). Links only point at pages that exist;
// section links use "/#…" so the footer also works if reused on other pages.

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
    {
        title: "For patients",
        links: [
            { label: "Book a session", href: "/auth/signup?as=patient" },
            { label: "Find a specialist", href: "/professionals" },
            { label: "How it works", href: "/#how" },
            { label: "Questions", href: "/#faq" },
        ],
    },
    {
        title: "Services",
        links: [
            { label: "Physiotherapy", href: "/services/physiotherapy" },
            { label: "Occupational therapy", href: "/services/occupational-therapy" },
            { label: "Speech therapy", href: "/services/speech-therapy" },
            { label: "Prosthetics", href: "/services/prosthetics" },
            { label: "Orthotics", href: "/services/orthotics" },
        ],
    },
    {
        title: "For specialists",
        links: [
            { label: "Apply as a Founding Specialist", href: "/auth/signup?as=pro" },
            { label: "Founding Specialist Programme", href: "/#specialists" },
            { label: "Pilot agreement", href: "/legal/pilot-agreement" },
            { label: "Log in", href: "/auth/login" },
        ],
    },
    {
        title: "Legal",
        links: [
            { label: "Privacy policy", href: "/legal/privacy" },
            { label: "Terms of use", href: "/legal/terms" },
        ],
    },
];

const F = "'Figtree',system-ui,sans-serif";

export default function SiteFooter() {
    const year = new Date().getFullYear();
    return (
        <footer className="site-footer" style={{ background: "#022449", color: "#c9d9ec", fontFamily: F }}>
            <div style={{ maxWidth: "1160px", margin: "0 auto", padding: "56px 24px 0" }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "40px 56px" }}>
                    {/* Brand */}
                    <div style={{ flex: "1 1 260px", maxWidth: "340px" }}>
                        <Link href="/" aria-label="Rehab360 home" style={{ display: "inline-block", background: "#fff", borderRadius: "12px", padding: "8px 12px" }}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src="/brand/logo-horizontal-web.png" alt="Rehab360" width={720} height={142} style={{ height: "34px", width: "auto", display: "block" }} />
                        </Link>
                        <p style={{ font: `400 15px/1.55 ${F}`, marginTop: "16px" }}>
                            Rehabilitation care online, from licensed and verified specialists in Nigeria.
                        </p>
                        <span style={{ display: "inline-block", marginTop: "14px", padding: "4px 12px", borderRadius: "99px", background: "rgba(27,125,14,0.25)", color: "#7ee87e", font: `600 13px ${F}` }}>
                            ● Pilot currently live
                        </span>
                    </div>

                    {/* Link columns */}
                    <div style={{ flex: "2 1 480px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "32px 24px" }}>
                        {COLUMNS.map(col => (
                            <nav key={col.title} aria-label={col.title}>
                                <h2 style={{ font: `700 14px ${F}`, color: "#fff", letterSpacing: "0.04em", textTransform: "uppercase", margin: 0 }}>{col.title}</h2>
                                <ul style={{ listStyle: "none", padding: 0, margin: "14px 0 0", display: "grid", gap: "10px" }}>
                                    {col.links.map(l => (
                                        <li key={l.label}>
                                            <Link href={l.href} className="site-footer-link" style={{ font: `400 15px ${F}`, color: "#c9d9ec", textDecoration: "none" }}>
                                                {l.label}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </nav>
                        ))}
                    </div>
                </div>

                {/* Safety notice */}
                <div role="note" style={{ marginTop: "40px", padding: "14px 16px", borderRadius: "12px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", display: "flex", gap: "12px", alignItems: "flex-start" }}>
                    <span aria-hidden="true" style={{ flexShrink: 0, width: "22px", height: "22px", borderRadius: "50%", background: "#f5b942", color: "#022449", display: "inline-flex", alignItems: "center", justifyContent: "center", font: `700 14px ${F}` }}>!</span>
                    <p style={{ font: `400 14px/1.5 ${F}`, margin: 0 }}>
                        <strong style={{ color: "#fff" }}>Rehab360 is not an emergency service.</strong>{" "}
                        If you have severe pain, chest pain, trouble breathing, sudden weakness or loss of feeling,
                        go to your nearest hospital or call <a href="tel:112" style={{ color: "#fff", fontWeight: 700 }}>112</a>.
                    </p>
                </div>

                {/* Bottom row */}
                <div style={{ marginTop: "28px", padding: "20px 0 28px", borderTop: "1px solid rgba(255,255,255,0.12)", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "10px 24px", font: `400 13px ${F}`, color: "#8aaccc" }}>
                    <span>© {year} Rehab360. All rights reserved.</span>
                    <span>Payments processed securely by Paystack.</span>
                </div>
            </div>
        </footer>
    );
}
