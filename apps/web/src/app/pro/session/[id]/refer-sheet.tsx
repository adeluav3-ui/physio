"use client";

import { useState } from "react";
import { BottomSheet, PillGroup } from "@physio/ui";

const DISCIPLINES = [
    { value: "PHYSIOTHERAPY", label: "Physio" },
    { value: "OCCUPATIONAL_THERAPY", label: "OT" },
    { value: "SPEECH_THERAPY", label: "Speech" },
    { value: "PROSTHETICS", label: "Prosthetics" },
    { value: "ORTHOTICS", label: "Orthotics" },
] as const;
const URGENCY = [
    { value: "ROUTINE", label: "Routine" },
    { value: "SOON", label: "Soon" },
    { value: "URGENT", label: "Urgent" },
] as const;

/** Refer the patient to another specialist (moved here from the old Refer tab). */
export function ReferSheet({ open, onClose, patientId }: { open: boolean; onClose: () => void; patientId: string | null }) {
    const [discipline, setDiscipline] = useState<string>("PHYSIOTHERAPY");
    const [urgency, setUrgency] = useState<string>("ROUTINE");
    const [reason, setReason] = useState("");
    const [shareNote, setShareNote] = useState(false);
    const [sharePlan, setSharePlan] = useState(false);
    const [sending, setSending] = useState(false);
    const [sent, setSent] = useState(false);
    const [err, setErr] = useState<string | null>(null);

    async function submit() {
        if (!patientId) return;
        setSending(true); setErr(null);
        try {
            const r = await fetch("/api/proxy/referrals", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ patientId, toDiscipline: discipline, reason, urgency, shareAssessmentNote: shareNote, sharePlan }),
            });
            if (!r.ok) { const b = await r.json().catch(() => ({})); throw new Error((b as { message?: string }).message ?? "Could not send the referral"); }
            setSent(true);
        } catch (e) {
            setErr((e as Error).message);
        } finally {
            setSending(false);
        }
    }

    const ok = reason.trim().length >= 10 && !sending && !!patientId;
    return (
        <BottomSheet open={open} onClose={onClose} title="Refer to a specialist"
            footer={sent
                ? <button type="button" className="btn btn2" onClick={() => { setSent(false); setReason(""); }}>Send another</button>
                : <button type="button" className="btn" disabled={!ok} onClick={() => void submit()}>{sending ? "Sending…" : "Send referral"}</button>}>
            {sent ? (
                <div role="status" style={{ padding: 16, borderRadius: 12, background: "#e6f4e1", color: "#0f5a08" }}>
                    <b>Referral sent.</b> The patient must consent before their information is shared.
                </div>
            ) : (
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
                    <div><div className="r-label">Discipline</div><PillGroup label="Discipline" options={DISCIPLINES} value={discipline} onChange={v => setDiscipline(v as string)} /></div>
                    <div><div className="r-label">Urgency</div><PillGroup label="Urgency" options={URGENCY} value={urgency} onChange={v => setUrgency(v as string)} /></div>
                    <div>
                        <label className="r-label" htmlFor="refer-reason">Reason (at least 10 characters)</label>
                        <textarea id="refer-reason" className="r-textarea" value={reason} onChange={e => setReason(e.target.value)} placeholder="Clinical reason for the referral" />
                    </div>
                    <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 4 }}>
                        <legend className="r-label">Share with the specialist (patient must consent)</legend>
                        {([["Assessment note", shareNote, setShareNote], ["Exercise plan", sharePlan, setSharePlan]] as const).map(([label, val, set]) => (
                            <label key={label} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, font: "400 15px 'Figtree',sans-serif" }}>
                                <input type="checkbox" checked={val} onChange={e => set(e.target.checked)} style={{ width: 20, height: 20, accentColor: "#1b7d0e" }} />
                                {label}
                            </label>
                        ))}
                    </fieldset>
                    {err && <p role="alert" style={{ margin: 0, color: "#8f1d1d", font: "500 14px 'Figtree',sans-serif" }}>{err}</p>}
                </div>
            )}
        </BottomSheet>
    );
}
