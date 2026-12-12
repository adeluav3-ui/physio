"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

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
        <div className="pd-nudge">
            <div className="pd-nudge-text">
                <p className="pd-nudge-title">Complete your profile</p>
                <p className="pd-nudge-sub">We need a few details before your first booking.</p>
            </div>
            <Link href="/app/profile" className="pd-nudge-btn" aria-label="Finish your profile">
                Finish
            </Link>
        </div>
    );
}
