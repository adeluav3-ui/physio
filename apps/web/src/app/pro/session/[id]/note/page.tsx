"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type NoteFields = { subjective: string; objective: string; assessment: string; plan: string };
type OutcomeMeasures = { painNow: string; painBest: string; odi: string; sitToStand: string };
type NextStep = "follow1w" | "follow2w" | "discharge" | "refer";
type Addendum = { id: string; body: string; addedAt: string };

type NoteData = NoteFields & {
    outcomeMeasures?: Record<string, number | null>;
    signedAt?: string | null;
    addenda?: Addendum[];
};

type SummaryData = { id: string; body: string; approvedAt?: string | null };
type AppointmentSnap = { type: string; mode?: string | null; startsAt: string; patient: { user: { name: string } } | null };
type ActivePackage = { id: string; remaining: number; size: number; expiresAt: string };

const NAV = "#022449";
const GREEN = "#1b7d0e";
const BLUE = "#076889";
const MUTED = "#4f6478";
const BORDER = "#d9e3ec";

function useWindowWidth() {
    const [width, setWidth] = useState(1280);
    useEffect(() => {
        setWidth(window.innerWidth);
        const h = () => setWidth(window.innerWidth);
        window.addEventListener("resize", h);
        return () => window.removeEventListener("resize", h);
    }, []);
    return width;
}

const NEXT_STEPS: { id: NextStep; label: string }[] = [
    { id: "follow1w", label: "Follow-up in 1 week" },
    { id: "follow2w", label: "Follow-up in 2 weeks" },
    { id: "discharge", label: "Discharge" },
    { id: "refer", label: "Refer on" },
];

const SOAP_LABELS: Record<keyof NoteFields, string> = {
    subjective: "S · Subjective",
    objective: "O · Objective",
    assessment: "A · Assessment",
    plan: "P · Plan",
};
const SOAP_PLACEHOLDERS: Record<keyof NoteFields, string> = {
    subjective: "Patient's report and symptoms",
    objective: "What you observed and measured",
    assessment: "Your clinical assessment",
    plan: "Treatment plan and next steps",
};

export default function PhysioNotePage() {
    const router = useRouter();
    const params = useParams<{ id: string }>();
    const windowWidth = useWindowWidth();
    const isMobile = windowWidth < 1024;

    const [note, setNote] = useState<NoteFields>({ subjective: "", objective: "", assessment: "", plan: "" });
    const [outcomes, setOutcomes] = useState<OutcomeMeasures>({ painNow: "", painBest: "", odi: "", sitToStand: "" });
    const [nextStep, setNextStep] = useState<NextStep>("follow1w");
    const [appt, setAppt] = useState<AppointmentSnap | null>(null);
    const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
    const [signing, setSigning] = useState(false);
    const [signed, setSigned] = useState(false);
    const [signedAt, setSignedAt] = useState<string | null>(null);
    const [addenda, setAddenda] = useState<Addendum[]>([]);
    const [addendumText, setAddendumText] = useState("");
    const [addingAddendum, setAddingAddendum] = useState(false);
    const [addendumOpen, setAddendumOpen] = useState(false);
    const [summaryData, setSummaryData] = useState<SummaryData | null>(null);
    const [summary, setSummary] = useState("");
    const [savingSummary, setSavingSummary] = useState(false);
    const [approvingSummary, setApprovingSummary] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [activePackage, setActivePackage] = useState<ActivePackage | null>(null);
    const [followUpDate, setFollowUpDate] = useState("");
    const [followUpTime, setFollowUpTime] = useState("");
    const [followUpMode, setFollowUpMode] = useState<"CHAT" | "AUDIO" | "VIDEO">("VIDEO");
    const saveTimer = useRef<ReturnType<typeof setTimeout>>();
    const summaryTimer = useRef<ReturnType<typeof setTimeout>>();

    useEffect(() => {
        fetch(`/api/proxy/sessions/${params.id}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d: { type?: string; mode?: string; startsAt?: string; patient?: { user?: { name?: string } } } | null) => {
                if (d) setAppt({ type: d.type ?? "Session", mode: d.mode ?? null, startsAt: d.startsAt ?? new Date().toISOString(), patient: d.patient?.user?.name ? { user: { name: d.patient.user.name } } : null });
            })
            .catch(() => {});

        fetch(`/api/proxy/sessions/${params.id}/notes`)
            .then((r) => (r.ok ? r.json() : null))
            .then((n: NoteData | null) => {
                if (!n) return;
                setNote({ subjective: n.subjective ?? "", objective: n.objective ?? "", assessment: n.assessment ?? "", plan: n.plan ?? "" });
                if (n.outcomeMeasures) {
                    setOutcomes({
                        painNow: n.outcomeMeasures["painNow"] != null ? String(n.outcomeMeasures["painNow"]) : n.outcomeMeasures["pain"] != null ? String(n.outcomeMeasures["pain"]) : "",
                        painBest: n.outcomeMeasures["painBest"] != null ? String(n.outcomeMeasures["painBest"]) : "",
                        odi: n.outcomeMeasures["odi"] != null ? String(n.outcomeMeasures["odi"]) : n.outcomeMeasures["function"] != null ? String(n.outcomeMeasures["function"]) : "",
                        sitToStand: n.outcomeMeasures["sitToStand"] != null ? String(n.outcomeMeasures["sitToStand"]) : "",
                    });
                }
                if (n.signedAt) { setSigned(true); setSignedAt(n.signedAt); setAddenda(n.addenda ?? []); }
            })
            .catch(() => {});

        fetch(`/api/proxy/sessions/${params.id}/patient-summary`)
            .then((r) => (r.ok ? r.json() : null))
            .then((s: SummaryData | null) => { if (s) { setSummaryData(s); setSummary(s.body ?? ""); } })
            .catch(() => {});

        fetch(`/api/proxy/packages/active-for-appointment/${params.id}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d: { package: ActivePackage | null } | null) => { if (d?.package) setActivePackage(d.package); })
            .catch(() => {});
    }, [params.id]);

    const persistNote = useCallback((n: NoteFields) => {
        setSaveStatus("saving");
        const om: Record<string, number | null> = {};
        if (outcomes.painNow) om["painNow"] = Number(outcomes.painNow);
        if (outcomes.painBest) om["painBest"] = Number(outcomes.painBest);
        if (outcomes.odi) om["odi"] = Number(outcomes.odi);
        if (outcomes.sitToStand) om["sitToStand"] = Number(outcomes.sitToStand);
        fetch("/api/proxy/sessions/notes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ appointmentId: params.id, ...n, outcomeMeasures: om }),
        }).then(() => setSaveStatus("saved")).catch(() => setSaveStatus("idle"));
    }, [params.id, outcomes]);

    function updateNote(field: keyof NoteFields, value: string) {
        if (signed) return;
        const updated = { ...note, [field]: value };
        setNote(updated);
        setSaveStatus("idle");
        clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => persistNote(updated), 1500);
    }

    function updateSummary(value: string) {
        setSummary(value);
        clearTimeout(summaryTimer.current);
        summaryTimer.current = setTimeout(() => {
            setSavingSummary(true);
            fetch(`/api/proxy/sessions/${params.id}/patient-summary`, {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ body: value }),
            }).then((r) => (r.ok ? r.json() : null)).then((s: SummaryData | null) => { if (s) setSummaryData(s); }).catch(() => {}).finally(() => setSavingSummary(false));
        }, 1500);
    }

    async function onSign() {
        setSigning(true);
        setError(null);
        try {
            const om = { painNow: outcomes.painNow ? Number(outcomes.painNow) : null, painBest: outcomes.painBest ? Number(outcomes.painBest) : null, odi: outcomes.odi ? Number(outcomes.odi) : null, sitToStand: outcomes.sitToStand ? Number(outcomes.sitToStand) : null };
            await fetch("/api/proxy/sessions/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ appointmentId: params.id, ...note, outcomeMeasures: om }) });
            const res = await fetch(`/api/proxy/sessions/${params.id}/notes/sign`, { method: "POST", headers: { "Content-Type": "application/json" } });
            if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error((b as { message?: string }).message ?? "Failed to sign"); }
            const signed = await res.json() as NoteData;
            setSigned(true);
            setSignedAt(signed.signedAt ?? new Date().toISOString());
            setSaveStatus("saved");
            if ((nextStep === "follow1w" || nextStep === "follow2w") && activePackage && followUpDate && followUpTime) {
                const startsAt = new Date(`${followUpDate}T${followUpTime}:00`);
                const endsAt = new Date(startsAt.getTime() + 30 * 60_000);
                await fetch("/api/proxy/packages/book-followup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ appointmentId: params.id, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), mode: followUpMode }) }).catch(() => {});
            }
            if (nextStep === "refer") router.push(`/pro/referrals?appointmentId=${params.id}`);
            else router.push(`/pro/session/${params.id}/feedback`);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setSigning(false);
        }
    }

    async function onSaveDraft() {
        const om = { painNow: outcomes.painNow ? Number(outcomes.painNow) : null, painBest: outcomes.painBest ? Number(outcomes.painBest) : null, odi: outcomes.odi ? Number(outcomes.odi) : null, sitToStand: outcomes.sitToStand ? Number(outcomes.sitToStand) : null };
        setSaveStatus("saving");
        try {
            await fetch("/api/proxy/sessions/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ appointmentId: params.id, ...note, outcomeMeasures: om }) });
            setSaveStatus("saved");
        } catch { setSaveStatus("idle"); }
    }

    async function onAddAddendum() {
        if (!addendumText.trim()) return;
        setAddingAddendum(true);
        try {
            const res = await fetch(`/api/proxy/sessions/${params.id}/notes/addendum`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: addendumText }) });
            if (!res.ok) throw new Error("Failed");
            const a = await res.json() as Addendum;
            setAddenda((prev) => [...prev, a]);
            setAddendumText("");
            setAddendumOpen(false);
        } catch { setError("Could not save addendum"); } finally { setAddingAddendum(false); }
    }

    async function onApproveSummary() {
        setApprovingSummary(true);
        setError(null);
        try {
            const res = await fetch(`/api/proxy/sessions/${params.id}/patient-summary/approve`, { method: "POST", headers: { "Content-Type": "application/json" } });
            if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error((b as { message?: string }).message ?? "Failed"); }
            const s = await res.json() as SummaryData;
            setSummaryData(s);
        } catch (e) { setError((e as Error).message); } finally { setApprovingSummary(false); }
    }

    const canSign = !signed && note.assessment.trim().length > 0 && note.plan.trim().length > 0;
    const summaryApproved = Boolean(summaryData?.approvedAt);
    const patientName = appt?.patient?.user?.name ?? "Patient";
    const saveChipColor = saveStatus === "saved" ? { bg: "#e6f4e1", color: "#0f5a08" } : { bg: "#e3f1f6", color: "#07506b" };
    const saveChipLabel = saveStatus === "saved" ? "Saved" : saveStatus === "saving" ? "Saving…" : "Draft";

    const textareaStyle = (locked: boolean): React.CSSProperties => ({
        boxSizing: "border-box", width: "100%", minHeight: 120,
        border: "1px solid #b4c4d3", borderRadius: 10, padding: 12,
        font: "400 16px/1.45 'Figtree', sans-serif", color: NAV,
        background: locked ? "#f4f8fb" : "#fff",
        resize: locked ? "none" : "vertical", outline: "none",
    });

    const numberInput = (locked: boolean): React.CSSProperties => ({
        boxSizing: "border-box", width: "100%", minHeight: 48,
        border: "1px solid #b4c4d3", borderRadius: 10, padding: "0 12px",
        font: "400 16px 'Figtree', sans-serif", color: NAV,
        background: locked ? "#f4f8fb" : "#fff", outline: "none",
    });

    // ── Shared blocks ─────────────────────────────────────────────────────────

    const soapFields = (
        <>
            {(["subjective", "objective", "assessment", "plan"] as const).map((f) => (
                <div key={f} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <label style={{ font: "600 13px 'Figtree', sans-serif", color: MUTED }} htmlFor={`soap-${f}`}>{SOAP_LABELS[f]}</label>
                    <textarea
                        id={`soap-${f}`}
                        value={note[f]}
                        readOnly={signed}
                        onChange={(e) => updateNote(f, e.target.value)}
                        placeholder={SOAP_PLACEHOLDERS[f]}
                        style={textareaStyle(signed)}
                    />
                </div>
            ))}
        </>
    );

    const outcomeFields = (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {([
                { key: "painNow" as const, label: "Pain now (0–10)" },
                { key: "painBest" as const, label: "Pain best (0–10)" },
                { key: "odi" as const, label: "ODI score (%)" },
                { key: "sitToStand" as const, label: "Sit to stand (reps)" },
            ]).map(({ key, label }) => (
                <div key={key} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <label style={{ font: "600 13px 'Figtree', sans-serif", color: MUTED }} htmlFor={`om-${key}`}>{label}</label>
                    <input id={`om-${key}`} type="number" min={0} value={outcomes[key]} readOnly={signed}
                        onChange={(e) => !signed && setOutcomes((p) => ({ ...p, [key]: e.target.value }))}
                        style={numberInput(signed)} />
                </div>
            ))}
        </div>
    );

    const nextStepPills = (
        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 2 }}>
            {NEXT_STEPS.map((s) => (
                <button key={s.id} disabled={signed} onClick={() => setNextStep(s.id)}
                    style={{ display: "inline-flex", alignItems: "center", whiteSpace: "nowrap", minHeight: 44, padding: "0 16px", borderRadius: 99, border: `1px solid ${nextStep === s.id ? "#4eb91e" : BORDER}`, background: nextStep === s.id ? "#e6f4e1" : "#fff", color: nextStep === s.id ? "#0f5a08" : NAV, font: "600 15px 'Figtree', sans-serif", cursor: signed ? "default" : "pointer" }}>
                    {s.label}
                </button>
            ))}
        </div>
    );

    const addendumBlock = (
        <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, overflow: "hidden" }}>
            {addenda.map((a) => (
                <div key={a.id} style={{ padding: "12px 16px", borderBottom: `1px solid ${BORDER}`, borderLeft: `3px solid ${BORDER}` }}>
                    <div style={{ font: "500 12px 'Figtree', sans-serif", color: MUTED, marginBottom: 4 }}>
                        {new Date(a.addedAt).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </div>
                    <div style={{ font: "400 15px/1.5 'Figtree', sans-serif" }}>{a.body}</div>
                </div>
            ))}
            <button
                onClick={() => setAddendumOpen((v) => !v)}
                style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", background: "none", border: "none", cursor: "pointer", font: "600 15px 'Figtree', sans-serif", color: NAV }}>
                <span>Add an addendum</span>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {addendumOpen ? <path d="M5 12h14"/> : <><path d="M5 12h14"/><path d="M12 5v14"/></>}
                </svg>
            </button>
            {addendumOpen && (
                <div style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
                    <textarea value={addendumText} onChange={(e) => setAddendumText(e.target.value)} rows={3} placeholder="Write an addendum…"
                        style={{ boxSizing: "border-box", width: "100%", minHeight: 96, border: "1px solid #b4c4d3", borderRadius: 10, padding: 12, font: "400 16px/1.45 'Figtree', sans-serif", color: NAV, resize: "vertical", outline: "none" }} />
                    <button onClick={onAddAddendum} disabled={!addendumText.trim() || addingAddendum}
                        style={{ minHeight: 48, borderRadius: 10, background: addendumText.trim() && !addingAddendum ? GREEN : "#9db8a0", color: "#fff", font: "600 15px 'Figtree', sans-serif", border: 0, cursor: addendumText.trim() && !addingAddendum ? "pointer" : "not-allowed" }}>
                        {addingAddendum ? "Saving…" : "Save addendum"}
                    </button>
                </div>
            )}
        </div>
    );

    const addendumLocked = (
        <div aria-disabled="true" style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: "14px 16px", display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ font: "600 15px 'Figtree', sans-serif", color: NAV }}>Add an addendum</div>
                <div style={{ font: "400 13px 'Figtree', sans-serif", color: MUTED }}>Available after signing. Signed notes can only be added to.</div>
            </div>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9fb0c0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
        </div>
    );

    const typeLabel = appt ? appt.type.charAt(0) + appt.type.slice(1).toLowerCase().replace(/_/g, " ") : "";
    const modeLabel = appt?.mode ? appt.mode.charAt(0) + appt.mode.slice(1).toLowerCase() : "";
    const whenLabel = appt ? (new Date(appt.startsAt).toDateString() === new Date().toDateString() ? "today" : new Date(appt.startsAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })) : "";

    const signedBanner = signed && (
        <div style={{ background: "#e3f4e8", border: "1px solid #a3d9b1", borderRadius: 12, padding: "12px 16px", font: "500 14px 'Figtree', sans-serif", color: "#1d5c34" }}>
            Note signed{signedAt ? ` · ${new Date(signedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}. Use an addendum for any changes.
        </div>
    );

    // ══════════════════════════════════════════════════════════════════════════
    // MOBILE LAYOUT
    // ══════════════════════════════════════════════════════════════════════════
    if (isMobile) {
        return (
            <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh", background: "#f4f8fb", fontFamily: "'Figtree', system-ui, sans-serif", color: NAV }}>
                {/* Brand strip */}
                <div style={{ height: 5, background: "linear-gradient(90deg,#4eb91e 0%,#0eaf90 50%,#076889 100%)", flexShrink: 0 }} />

                {/* Header */}
                <header style={{ background: "#fff", borderBottom: `1px solid ${BORDER}`, padding: "10px 16px", display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                    <button onClick={() => router.back()} aria-label="Go back" style={{ background: "none", border: "none", cursor: "pointer", color: MUTED, display: "flex", alignItems: "center", justifyContent: "center", width: 44, height: 44, marginLeft: -12, flexShrink: 0 }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                    </button>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ font: "700 17px 'Figtree', sans-serif" }}>Session note</div>
                        <div style={{ font: "400 14px 'Figtree', sans-serif", color: MUTED }}>{patientName}{whenLabel ? ` · ${whenLabel}` : ""}</div>
                    </div>
                    <span style={{ display: "inline-flex", alignItems: "center", padding: "3px 10px", borderRadius: 99, background: signed ? "#e6f4e1" : saveChipColor.bg, color: signed ? "#0f5a08" : saveChipColor.color, font: "600 12px 'Figtree', sans-serif", flexShrink: 0 }}>
                        {signed ? "Signed" : saveChipLabel}
                    </span>
                </header>

                {/* Scrollable content */}
                <div style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 14, paddingBottom: 100 }}>
                    {signedBanner}

                    {/* SOAP textareas */}
                    {soapFields}

                    {/* Outcome measures */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        <div style={{ font: "600 13px 'Figtree', sans-serif", color: MUTED }}>Outcome measures</div>
                        {outcomeFields}
                    </div>

                    {/* Next step */}
                    {!signed && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            <div style={{ font: "600 13px 'Figtree', sans-serif", color: MUTED }}>Next step</div>
                            {nextStepPills}
                        </div>
                    )}

                    {/* Package follow-up scheduler */}
                    {!signed && (nextStep === "follow1w" || nextStep === "follow2w") && activePackage && (
                        <div style={{ background: "#fff", border: `1.5px solid ${GREEN}`, borderRadius: 14, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
                            <div style={{ font: "700 15px 'Figtree', sans-serif" }}>Schedule next session</div>
                            <div style={{ font: "400 13px 'Figtree', sans-serif", color: MUTED }}>{activePackage.remaining} session{activePackage.remaining !== 1 ? "s" : ""} remaining in package</div>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                                <div>
                                    <label htmlFor="m-fu-date" style={{ display: "block", font: "600 13px 'Figtree', sans-serif", marginBottom: 6, color: NAV }}>Date</label>
                                    <input id="m-fu-date" type="date" value={followUpDate} min={new Date().toISOString().split("T")[0]} onChange={(e) => setFollowUpDate(e.target.value)} style={{ boxSizing: "border-box", width: "100%", minHeight: 48, border: "1px solid #b4c4d3", borderRadius: 10, padding: "0 12px", font: "16px 'Figtree', sans-serif", color: NAV }} />
                                </div>
                                <div>
                                    <label htmlFor="m-fu-time" style={{ display: "block", font: "600 13px 'Figtree', sans-serif", marginBottom: 6, color: NAV }}>Time</label>
                                    <input id="m-fu-time" type="time" value={followUpTime} onChange={(e) => setFollowUpTime(e.target.value)} style={{ boxSizing: "border-box", width: "100%", minHeight: 48, border: "1px solid #b4c4d3", borderRadius: 10, padding: "0 12px", font: "16px 'Figtree', sans-serif", color: NAV }} />
                                </div>
                            </div>
                            <div style={{ display: "flex", gap: 8 }}>
                                {(["VIDEO", "AUDIO", "CHAT"] as const).map((m) => (
                                    <button key={m} onClick={() => setFollowUpMode(m)} style={{ flex: 1, minHeight: 44, borderRadius: 10, border: followUpMode === m ? `1.5px solid ${GREEN}` : "1.5px solid #c3d1de", background: followUpMode === m ? "#e6f4e1" : "#fff", color: followUpMode === m ? GREEN : MUTED, font: "600 13px 'Figtree', sans-serif", cursor: "pointer" }}>
                                        {m.charAt(0) + m.slice(1).toLowerCase()}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Addendum (only after signing) */}
                    {signed ? addendumBlock : addendumLocked}

                    {/* Patient summary */}
                    {signed && (
                        <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 14, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <div style={{ font: "700 15px 'Figtree', sans-serif" }}>Summary for patient</div>
                                <span style={{ padding: "3px 10px", borderRadius: 99, background: summaryApproved ? "#e6f4e1" : "#e3f1f6", color: summaryApproved ? "#0f5a08" : "#07506b", font: "600 12px 'Figtree', sans-serif" }}>
                                    {summaryApproved ? "Sent" : savingSummary ? "Saving…" : summaryData ? "Saved" : "Draft"}
                                </span>
                            </div>
                            <textarea value={summary} onChange={(e) => updateSummary(e.target.value)} readOnly={summaryApproved} rows={5} placeholder="Plain-language summary of what you found and what to do…"
                                style={{ boxSizing: "border-box", width: "100%", minHeight: 120, border: "1px solid #b4c4d3", borderRadius: 10, padding: 12, font: "400 16px/1.45 'Figtree', sans-serif", color: NAV, background: summaryApproved ? "#f4f8fb" : "#fff", resize: "vertical", outline: "none" }} />
                            {!summaryApproved && (
                                <button onClick={onApproveSummary} disabled={!summary.trim() || approvingSummary}
                                    style={{ minHeight: 48, borderRadius: 10, background: summary.trim() && !approvingSummary ? NAV : "#8fa7bf", color: "#fff", font: "600 15px 'Figtree', sans-serif", border: 0, cursor: summary.trim() && !approvingSummary ? "pointer" : "not-allowed" }}>
                                    {approvingSummary ? "Sending…" : "Send to patient"}
                                </button>
                            )}
                        </div>
                    )}

                    {error && <p style={{ font: "400 14px 'Figtree', sans-serif", color: "#b91c1c", margin: 0 }}>{error}</p>}
                </div>

                {/* Sticky bottom bar */}
                {!signed && (
                    <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "#fff", borderTop: `1px solid ${BORDER}`, padding: "12px 16px", paddingBottom: "calc(12px + env(safe-area-inset-bottom))", display: "flex", gap: 10, zIndex: 20 }}>
                        <button onClick={onSaveDraft} disabled={saveStatus === "saving"}
                            style={{ flex: 1, minHeight: 48, borderRadius: 10, border: `1px solid ${BORDER}`, background: "#fff", color: NAV, font: "600 15px 'Figtree', sans-serif", cursor: "pointer" }}>
                            {saveStatus === "saving" ? "Saving…" : "Save draft"}
                        </button>
                        <button onClick={onSign} disabled={!canSign || signing}
                            style={{ flex: 2, minHeight: 48, borderRadius: 10, border: 0, background: canSign && !signing ? GREEN : "#9db8a0", color: "#fff", font: "600 15px 'Figtree', sans-serif", cursor: canSign && !signing ? "pointer" : "not-allowed" }}>
                            {signing ? "Signing…" : "Sign and submit"}
                        </button>
                    </div>
                )}
            </div>
        );
    }

    // ══════════════════════════════════════════════════════════════════════════
    // DESKTOP LAYOUT (inside the pro shell sidebar)
    // ══════════════════════════════════════════════════════════════════════════
    return (
        <div style={{ width: "100%", fontFamily: "'Figtree', system-ui, sans-serif", color: NAV }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 16, maxWidth: 1200, marginBottom: 20 }}>
                <button onClick={() => router.back()} aria-label="Go back" style={{ background: "none", border: `1px solid ${BORDER}`, borderRadius: 10, cursor: "pointer", color: MUTED, display: "flex", alignItems: "center", justifyContent: "center", width: 44, height: 44, flexShrink: 0 }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                </button>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <h1 style={{ margin: 0, font: "700 26px 'Figtree', sans-serif" }}>Session note</h1>
                    <div style={{ font: "400 15px 'Figtree', sans-serif", color: MUTED, marginTop: 4 }}>
                        {[patientName, typeLabel, modeLabel, whenLabel].filter(Boolean).join(" · ")}
                    </div>
                </div>
                <span style={{ display: "inline-block", padding: "4px 10px", borderRadius: 99, font: "600 12px 'Figtree', sans-serif", background: signed ? "#e6f4e1" : saveChipColor.bg, color: signed ? "#0f5a08" : saveChipColor.color, marginTop: 6 }}>
                    {signed ? `Signed${signedAt ? ` · ${new Date(signedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}` : saveChipLabel}
                </span>
            </div>

            {/* Body */}
            <div style={{ display: "flex", gap: 20, alignItems: "flex-start", maxWidth: 1200 }}>
                {/* Main: SOAP note */}
                <main style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
                    {signedBanner}
                    <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 14, padding: 20 }}>
                        <div style={{ font: "700 18px 'Figtree', sans-serif", marginBottom: 16 }}>SOAP Note</div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                            {(["subjective", "objective", "assessment", "plan"] as const).map((f) => (
                                <div key={f} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                    <label style={{ font: "600 14px 'Figtree', sans-serif", color: MUTED }} htmlFor={`d-soap-${f}`}>{SOAP_LABELS[f]}</label>
                                    <textarea id={`d-soap-${f}`} value={note[f]} readOnly={signed} onChange={(e) => updateNote(f, e.target.value)} placeholder={SOAP_PLACEHOLDERS[f]}
                                        style={{ boxSizing: "border-box", width: "100%", minHeight: 120, border: "1px solid #b4c4d3", borderRadius: 10, padding: 12, font: "400 16px/1.45 'Figtree', sans-serif", color: NAV, background: signed ? "#f4f8fb" : "#fff", resize: signed ? "none" : "vertical", outline: "none" }} />
                                </div>
                            ))}
                        </div>
                    </div>
                </main>

                {/* Right column: 320px */}
                <aside style={{ flex: "0 0 320px", display: "flex", flexDirection: "column", gap: 16 }}>
                    {/* Outcome measures */}
                    <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 14, padding: 20 }}>
                        <div style={{ font: "700 16px 'Figtree', sans-serif", marginBottom: 12 }}>Outcome measures</div>
                        {outcomeFields}
                    </div>

                    {/* Next step */}
                    {!signed && (
                        <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 14, padding: 20 }}>
                            <div style={{ font: "700 16px 'Figtree', sans-serif", marginBottom: 12 }}>Next step</div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                {NEXT_STEPS.map((s) => (
                                    <button key={s.id} onClick={() => setNextStep(s.id)}
                                        style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: "10px 14px", border: nextStep === s.id ? `1.5px solid ${GREEN}` : "1.5px solid #c3d1de", borderRadius: 10, background: nextStep === s.id ? "#e6f4e1" : "#fff", font: "600 14px 'Figtree', sans-serif", cursor: "pointer", color: nextStep === s.id ? "#0f5a08" : NAV }}>
                                        <span style={{ width: 18, height: 18, borderRadius: "50%", border: nextStep === s.id ? `2px solid ${GREEN}` : "2px solid #7d93a8", background: nextStep === s.id ? `radial-gradient(${GREEN} 45%, transparent 50%)` : undefined, flexShrink: 0, display: "inline-block" }} />
                                        {s.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Package scheduler */}
                    {!signed && (nextStep === "follow1w" || nextStep === "follow2w") && activePackage && (
                        <div style={{ background: "#fff", border: `1.5px solid ${GREEN}`, borderRadius: 14, padding: 20 }}>
                            <div style={{ font: "700 15px 'Figtree', sans-serif", marginBottom: 4 }}>Schedule next session</div>
                            <div style={{ font: "400 13px 'Figtree', sans-serif", color: MUTED, marginBottom: 12 }}>{activePackage.remaining} session{activePackage.remaining !== 1 ? "s" : ""} remaining</div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                <label htmlFor="d-fu-date" style={{ font: "600 13px 'Figtree', sans-serif", color: NAV }}>Date</label>
                                <input id="d-fu-date" type="date" value={followUpDate} min={new Date().toISOString().split("T")[0]} onChange={(e) => setFollowUpDate(e.target.value)} style={{ boxSizing: "border-box", width: "100%", minHeight: 44, border: "1px solid #b4c4d3", borderRadius: 10, padding: "0 12px", font: "16px 'Figtree', sans-serif", color: NAV }} />
                                <label htmlFor="d-fu-time" style={{ font: "600 13px 'Figtree', sans-serif", color: NAV }}>Time</label>
                                <input id="d-fu-time" type="time" value={followUpTime} onChange={(e) => setFollowUpTime(e.target.value)} style={{ boxSizing: "border-box", width: "100%", minHeight: 44, border: "1px solid #b4c4d3", borderRadius: 10, padding: "0 12px", font: "16px 'Figtree', sans-serif", color: NAV }} />
                                <div style={{ display: "flex", gap: 6 }}>
                                    {(["VIDEO", "AUDIO", "CHAT"] as const).map((m) => (
                                        <button key={m} onClick={() => setFollowUpMode(m)} style={{ flex: 1, minHeight: 44, borderRadius: 8, border: followUpMode === m ? `1.5px solid ${GREEN}` : "1.5px solid #c3d1de", background: followUpMode === m ? "#e6f4e1" : "#fff", color: followUpMode === m ? GREEN : MUTED, font: "600 12px 'Figtree', sans-serif", cursor: "pointer" }}>
                                            {m.charAt(0) + m.slice(1).toLowerCase()}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Sign / save */}
                    {!signed && (
                        <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 14, padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
                            {error && <p style={{ font: "400 13px 'Figtree', sans-serif", color: "#b91c1c", margin: 0 }}>{error}</p>}
                            <button onClick={onSign} disabled={!canSign || signing}
                                style={{ width: "100%", minHeight: 48, borderRadius: 10, border: 0, background: canSign && !signing ? GREEN : "#9db8a0", color: "#fff", font: "600 15px 'Figtree', sans-serif", cursor: canSign && !signing ? "pointer" : "not-allowed" }}>
                                {signing ? "Signing…" : "Sign and submit"}
                            </button>
                            <button onClick={onSaveDraft} disabled={saveStatus === "saving"}
                                style={{ width: "100%", minHeight: 44, borderRadius: 10, border: `1px solid ${BORDER}`, background: "#fff", color: NAV, font: "600 15px 'Figtree', sans-serif", cursor: "pointer" }}>
                                {saveStatus === "saving" ? "Saving…" : "Save draft"}
                            </button>
                            <p style={{ font: "400 12px/1.5 'Figtree', sans-serif", color: MUTED, margin: 0 }}>Assessment and Plan fields are required to sign. Payment releases 24h after signing.</p>
                        </div>
                    )}
                    {signed ? addendumBlock : addendumLocked}

                    {/* Patient summary */}
                    <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 14, padding: 20 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                            <div style={{ font: "700 15px 'Figtree', sans-serif" }}>Patient summary</div>
                            <span style={{ padding: "3px 10px", borderRadius: 99, background: summaryApproved ? "#e6f4e1" : "#e3f1f6", color: summaryApproved ? "#0f5a08" : "#07506b", font: "600 12px 'Figtree', sans-serif" }}>
                                {summaryApproved ? "Sent" : savingSummary ? "Saving…" : summaryData ? "Saved" : "Draft"}
                            </span>
                        </div>
                        <textarea value={summary} onChange={(e) => updateSummary(e.target.value)} readOnly={summaryApproved} rows={6} placeholder="Plain-language summary for the patient…"
                            style={{ boxSizing: "border-box", width: "100%", minHeight: 160, border: "1px solid #b4c4d3", borderRadius: 10, padding: 12, font: "400 16px/1.45 'Figtree', sans-serif", color: NAV, background: summaryApproved ? "#f4f8fb" : "#fff", resize: summaryApproved ? "none" : "vertical", outline: "none" }} />
                        {!summaryApproved && (
                            <button onClick={onApproveSummary} disabled={!summary.trim() || approvingSummary}
                                style={{ width: "100%", minHeight: 44, marginTop: 10, borderRadius: 10, background: summary.trim() && !approvingSummary ? NAV : "#8fa7bf", color: "#fff", font: "600 15px 'Figtree', sans-serif", border: 0, cursor: summary.trim() && !approvingSummary ? "pointer" : "not-allowed" }}>
                                {approvingSummary ? "Sending…" : "Send to patient"}
                            </button>
                        )}
                    </div>

                </aside>
            </div>
        </div>
    );
}
