"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const BORDER = "#d9e3ec";
const MUTED = "#4f6478";
const GREEN = "#1b7d0e";

export function ProfileCompleteNudge() {
    const [incomplete, setIncomplete] = useState(false);

    useEffect(() => {
        fetch("/api/proxy/patients/me", { credentials: "include" })
            .then((r) => (r.ok ? r.json() : null))
            .then((p: { dob?: string; sex?: string; location?: string; emergencyContact?: string } | null) => {
                if (p) {
                    setIncomplete(!(p.dob && p.sex && p.location && p.emergencyContact));
                }
            })
            .catch(() => {});
    }, []);

    if (!incomplete) return null;

    return (
        <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: 16 }}>
            <p style={{ font: "600 15px 'Figtree', sans-serif", margin: 0 }}>Complete your profile</p>
            <p style={{ font: "400 14px 'Figtree', sans-serif", color: MUTED, margin: "4px 0 12px" }}>
                We need a few details before your first booking.
            </p>
            <Link href="/app/profile" style={{ font: "600 14px 'Figtree', sans-serif", color: GREEN }}>
                Complete profile
            </Link>
        </div>
    );
}
