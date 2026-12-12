import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import ProfessionalsClient from "./professionals-client";
import { shareMetadata } from "@/lib/site";

export const metadata: Metadata = {
    title: "Find a physiotherapist or rehabilitation specialist in Nigeria",
    description:
        "Search licensed, verified physiotherapists, occupational therapists, speech therapists, prosthetists and orthotists in Nigeria. See their experience and book an online session.",
    alternates: { canonical: "/professionals" },
    ...shareMetadata(
        "Find a physiotherapist or rehabilitation specialist in Nigeria | Rehab360",
        "Search licensed, verified physiotherapists, occupational therapists, speech therapists, prosthetists and orthotists in Nigeria.",
        "/professionals",
    ),
};

export type PublicProfessional = {
    userId: string;
    discipline: string;
    specialties: string[];
    bio: string;
    rateKobo: number;
    serviceArea: string;
    verified: boolean;
    photoUrl: string | null;
    languages: string[];
    sessionTypes: string[];
    pilotParticipant: boolean;
    yearsOfExperience: number | null;
    user: { id: string; name: string };
};

async function ProfessionalsList({ initialDiscipline }: { initialDiscipline?: string }) {
    let professionals: PublicProfessional[] = [];
    try {
        professionals = await apiFetch<PublicProfessional[]>("/physios");
    } catch {
        /* serve empty state */
    }
    return <ProfessionalsClient professionals={professionals} {...(initialDiscipline ? { initialDiscipline } : {})} />;
}

export default async function FindProfessionalsPage({ searchParams }: { searchParams: Promise<{ discipline?: string }> }) {
    const { discipline } = await searchParams;
    return (
        <div style={{ width: "100%", fontFamily: "'Figtree',system-ui,sans-serif", color: "#022449", background: "#f4f8fb" }}>
            <div style={{ maxWidth: "1160px", margin: "0 auto", padding: "0 24px" }}>
                <header style={{ display: "flex", flexWrap: "wrap" as const, gap: "16px", alignItems: "center", justifyContent: "space-between", padding: "20px 0" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <Link href="/"><img src="/brand/logo-horizontal-web.png" alt="Rehab360" width={720} height={142} style={{ height: "46px", width: "auto", display: "block" }} /></Link>
                    <div style={{ display: "flex", gap: "12px" }}>
                        <Link href="/auth/login" className="btn btn2">Log in</Link>
                        <Link href="/auth/signup?as=patient" className="btn">Sign up</Link>
                    </div>
                </header>
                <h1 style={{ font: "700 34px 'Figtree',sans-serif", marginTop: "12px", marginBottom: 0 }}>Find a specialist</h1>
                <p className="muted" style={{ font: "400 16px/1.5 'Figtree',sans-serif", margin: "8px 0 0", maxWidth: "720px" }}>
                    Licensed and verified physiotherapists, occupational therapists, speech therapists, prosthetists and orthotists across Nigeria, available online.
                </p>
                <Suspense fallback={<p className="muted" style={{ font: "400 14px 'Figtree',sans-serif", margin: "20px 0 12px" }}>Loading…</p>}>
                    <ProfessionalsList {...(discipline ? { initialDiscipline: discipline } : {})} />
                </Suspense>
            </div>
        </div>
    );
}
