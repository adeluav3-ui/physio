import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/landing-nav";
import SiteFooter from "@/components/site-footer";
import { SERVICES } from "@/lib/services";
import { breadcrumbLd, jsonLd, shareMetadata } from "@/lib/site";

const DESCRIPTION =
    "Online physiotherapy, occupational therapy, speech and language therapy, prosthetics and orthotics in Nigeria, from licensed and verified specialists.";

export const metadata: Metadata = {
    title: "Rehabilitation services online in Nigeria",
    description: DESCRIPTION,
    alternates: { canonical: "/services" },
    ...shareMetadata("Rehabilitation services online in Nigeria | Rehab360", DESCRIPTION, "/services"),
};

const F = "'Figtree',system-ui,sans-serif";

export default function ServicesPage() {
    return (
        <div style={{ width: "100%", fontFamily: F, color: "#022449", background: "#f4f8fb" }}>
            <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbLd([
                { name: "Home", path: "/" },
                { name: "Services", path: "/services" },
            ]))} />
            <div className="brand-strip" />
            <LandingNav />
            <main style={{ maxWidth: "1160px", margin: "0 auto", padding: "40px 24px 64px" }}>
                <h1 style={{ font: `700 clamp(30px, 7vw, 42px)/1.12 ${F}`, letterSpacing: "-0.02em", margin: 0 }}>Rehabilitation services, online</h1>
                <p style={{ font: `400 18px/1.6 ${F}`, color: "#4f6478", marginTop: "14px", maxWidth: "720px" }}>{DESCRIPTION}</p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "16px", marginTop: "32px" }}>
                    {SERVICES.map(s => (
                        <Link key={s.slug} href={`/services/${s.slug}`} className="card" style={{ padding: "22px", textDecoration: "none", color: "#022449" }}>
                            <h2 style={{ font: `700 21px ${F}`, margin: 0 }}>{s.title}</h2>
                            <p style={{ font: `400 15px/1.55 ${F}`, color: "#4f6478", margin: "8px 0 0" }}>{s.description}</p>
                            <span style={{ display: "inline-block", font: `600 14px ${F}`, color: "#1b7d0e", marginTop: "12px" }}>Learn more →</span>
                        </Link>
                    ))}
                </div>
            </main>
            <SiteFooter />
        </div>
    );
}
