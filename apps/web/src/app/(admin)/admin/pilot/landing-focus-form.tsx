"use client";

import { useState } from "react";
import type { LandingFocus } from "@physio/shared";
import { refreshLandingPages } from "./actions";

const OPTIONS: { value: LandingFocus; label: string; desc: string }[] = [
    {
        value: "specialists",
        label: "Recruit specialists",
        desc: "Founding Specialist section comes first, the top bar invites applications and the specialist button is highlighted.",
    },
    {
        value: "patients",
        label: "Recruit patients",
        desc: "The top bar invites bookings, the patient button is highlighted and How it works comes first.",
    },
    {
        value: "balanced",
        label: "Balanced",
        desc: "Both audiences get equal buttons and there is no top bar.",
    },
];

export default function LandingFocusForm({ initial }: { initial: LandingFocus }) {
    const [current, setCurrent] = useState<LandingFocus>(initial);
    const [saving, setSaving] = useState<LandingFocus | null>(null);
    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

    async function choose(value: LandingFocus) {
        if (value === current || saving) return;
        setSaving(value);
        setMessage(null);
        try {
            const res = await fetch("/api/proxy/admin/pilot-settings", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ landingFocus: value }),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data?.message ?? `HTTP ${res.status}`);
            }
            setCurrent(value);
            await refreshLandingPages().catch(() => { /* pages still update within a minute */ });
            setMessage({ ok: true, text: "Saved. The landing page now uses this focus." });
        } catch (e) {
            setMessage({ ok: false, text: `Could not save: ${(e as Error).message}` });
        } finally {
            setSaving(null);
        }
    }

    return (
        <div>
            <div role="radiogroup" aria-label="Landing page focus" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: "12px" }}>
                {OPTIONS.map(o => {
                    const on = o.value === current;
                    return (
                        <button
                            key={o.value}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            disabled={saving !== null}
                            onClick={() => choose(o.value)}
                            style={{
                                textAlign: "left", padding: on ? "13px" : "14px", borderRadius: "12px", cursor: saving ? "wait" : "pointer",
                                border: on ? "2px solid var(--green)" : "1px solid var(--line)",
                                background: on ? "var(--green-tint)" : "var(--surface)", color: "var(--navy)",
                            }}
                        >
                            <span style={{ display: "flex", alignItems: "center", gap: "8px", font: "700 15px 'Figtree',sans-serif" }}>
                                <span aria-hidden="true" style={{
                                    width: "16px", height: "16px", borderRadius: "50%", flexShrink: 0,
                                    border: on ? "5px solid var(--green)" : "2px solid var(--line-strong)", background: "#fff",
                                }} />
                                {o.label}
                                {saving === o.value && <span className="muted" style={{ font: "500 12px 'Figtree',sans-serif" }}>Saving…</span>}
                            </span>
                            <span className="muted" style={{ display: "block", font: "400 13px/1.45 'Figtree',sans-serif", marginTop: "6px" }}>{o.desc}</span>
                        </button>
                    );
                })}
            </div>
            {message && (
                <p role="status" style={{ font: "500 13px 'Figtree',sans-serif", marginTop: "12px", color: message.ok ? "var(--green-dark)" : "var(--danger-text)" }}>
                    {message.text}
                </p>
            )}
        </div>
    );
}
