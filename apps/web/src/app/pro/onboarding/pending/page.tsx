"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SIGNED_OUT_PATH, isInstalledApp } from "@/lib/app-mode";

export default function PhysioPendingPage() {
    const router = useRouter();
    const [checking, setChecking] = useState(true);
    const [signingOut, setSigningOut] = useState(false);
    // The installed app never shows the website, so its home-page button is hidden there.
    const [inApp, setInApp] = useState(false);
    useEffect(() => { setInApp(isInstalledApp()); }, []);

    useEffect(() => {
        fetch("/api/proxy/auth/me")
            .then(r => { if (!r.ok) throw new Error(); return r.json(); })
            .then(user => {
                if (user.role !== "PHYSIO" && user.role !== "PATIENT") throw new Error();
                setChecking(false);
            })
            .catch(() => { window.location.href = "/auth/login?next=/pro/onboarding/pending"; });
    }, []);

    async function signOut() {
        setSigningOut(true);
        await fetch("/api/session", { method: "DELETE" }).catch(() => {});
        router.replace(SIGNED_OUT_PATH);
        router.refresh();
    }

    if (checking) {
        return (
            <div style={{ display: "flex", minHeight: "100dvh", alignItems: "center", justifyContent: "center", fontFamily: "'Figtree',system-ui,sans-serif", background: "#f4f8fb" }}>
                <div className="muted" style={{ font: "400 15px 'Figtree',sans-serif" }}>Loading…</div>
            </div>
        );
    }

    return (
        <div style={{ width: "100%", padding: "24px", fontFamily: "'Figtree',system-ui,sans-serif", color: "#022449", background: "#f4f8fb", minHeight: "100dvh" }}>
            <div style={{ maxWidth: "1160px", margin: "0 auto" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/logo-horizontal-web.png" alt="Rehab360" style={{ height: "46px", width: "auto", display: "block" }} />
                <div style={{ maxWidth: "520px", margin: "80px auto 0", textAlign: "center" }}>
                    <div className="card" style={{ padding: "48px 32px" }}>
                        <div style={{ font: "700 26px 'Figtree',sans-serif" }}>Application received</div>
                        <p className="muted" style={{ font: "400 16px/1.6 'Figtree',sans-serif", marginTop: "12px" }}>
                            {"We're reviewing your MRTB registration details. This usually takes 1–2 business days."}
                            <br />
                            {"You'll receive an email when your profile is live."}
                        </p>
                        <div className="chip warn" style={{ marginTop: "20px" }}>Verification in progress</div>
                        <div style={{ display: "grid", gap: "12px", marginTop: "28px" }}>
                            {!inApp && (
                                <button
                                    type="button"
                                    className="btn"
                                    style={{ width: "100%" }}
                                    onClick={() => router.push("/")}
                                >
                                    Go to home page
                                </button>
                            )}
                            <button
                                type="button"
                                className="btn btn2"
                                style={{ width: "100%" }}
                                onClick={signOut}
                                disabled={signingOut}
                            >
                                {signingOut ? "Signing out…" : "Sign out"}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
