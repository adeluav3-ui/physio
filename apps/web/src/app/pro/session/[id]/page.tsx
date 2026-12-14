"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, Clock, Maximize2, Mic, MicOff, Minimize2, MonitorUp, Plus, Video, VideoOff } from "lucide-react";
import { TRIAL_RATING_LABELS } from "@physio/shared";
import { BottomSheet, ContentTabs, ModeChip, StatusChip, StickyActionBar, type SessionMode } from "@physio/ui";
import { AudioCallFrame, DailyCallFrame } from "@/components/daily-call";
import {
    DEFAULT_DOSE, ExerciseEditSheet, ExerciseLibrary, ExercisePreviewSheet, PatientViewSheet, PlanList,
    useExerciseLibrary, type Dose, type LibExercise, type PlanDraftItem,
} from "@/components/exercise-plan";
import { SessionChat } from "./session-chat";
import { TrialPanel, type Trial } from "./trial-panel";
import { ReferSheet } from "./refer-sheet";

type JoinData =
    | { mode: "VIDEO" | "AUDIO" | "HOME"; roomUrl: string; token: string; appointment: { id: string; startsAt: string; endsAt: string } }
    | { mode: "CHAT"; threadId: string; appointment: { id: string; startsAt: string; endsAt: string } };

type SessionData = {
    id: string;
    patientId: string;
    type: string;
    mode: string;
    startsAt: string;
    endsAt: string;
    intake: { complaint: string; bodyRegion: string; painScore: number; triage: { level: string } | null } | null;
    patient: { dob: string | null; sex: string | null; location: string | null; user: { name: string } } | null;
    physio?: { user: { name: string } } | null;
};

type NoteFields = { subjective: string; objective: string; assessment: string; plan: string };
type PhoneTab = "patient" | "note" | "plan" | "chat";
type DeskTab = "note" | "exercises" | "chat";
type Preview = { ex: LibExercise; dose: Dose };

const TYPE_LABEL: Record<string, string> = { INITIAL: "First consultation", FOLLOWUP: "Follow-up", FOLLOW_UP: "Follow-up", EXPRESS: "Express" };

function age(dob: string | null | undefined) {
    if (!dob) return null;
    return Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 3600 * 1000));
}
function initials(name: string) {
    return name.split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
}
function minutesBetween(a: string, b: string) {
    return Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60_000);
}
function fmtClock(ms: number) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Time left, ticking every second on its own. Kept out of the page's state so the
 * page (video call, plan, exercise library) does not re-render every second.
 */
function Countdown({ endsAt }: { endsAt: string }) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(t);
    }, []);
    return <>{fmtClock(new Date(endsAt).getTime() - now)}</>;
}

/** "Saved just now" / "Saved 3 min ago", refreshed every 15 s on its own. */
function SavedText({ saving, savedAt }: { saving: boolean; savedAt: number | null }) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (!savedAt) return;
        setNow(Date.now());
        const t = setInterval(() => setNow(Date.now()), 15_000);
        return () => clearInterval(t);
    }, [savedAt]);
    if (saving) return <>Saving…</>;
    if (!savedAt) return <>Changes save automatically</>;
    return <>{now - savedAt < 60_000 ? "Saved just now" : `Saved ${Math.floor((now - savedAt) / 60_000)} min ago`}</>;
}

/** Height of the visible viewport, so the chat composer sits above the on-screen keyboard. */
function useViewportHeight() {
    const [h, setH] = useState<number | null>(null);
    useEffect(() => {
        const vv = window.visualViewport;
        if (!vv) return;
        const on = () => setH(vv.height);
        on();
        vv.addEventListener("resize", on);
        return () => vv.removeEventListener("resize", on);
    }, []);
    return h;
}

function useIsDesktop() {
    const [d, setD] = useState(false);
    useEffect(() => {
        const mq = window.matchMedia("(min-width: 1024px)");
        const on = () => setD(mq.matches);
        on();
        mq.addEventListener("change", on);
        return () => mq.removeEventListener("change", on);
    }, []);
    return d;
}

export default function ProSessionPage() {
    const router = useRouter();
    const { id } = useParams<{ id: string }>();
    const isDesktop = useIsDesktop();
    const vh = useViewportHeight();

    // ── Session and call ────────────────────────────────────────────────────
    const [join, setJoin] = useState<JoinData | null>(null);
    const [session, setSession] = useState<SessionData | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [ending, setEnding] = useState(false);
    const [myId, setMyId] = useState<string | null>(null);
    const [micOn, setMicOn] = useState(true);
    const [cameraOn, setCameraOn] = useState(true);
    const [shareOn, setShareOn] = useState(false);
    const [callChatOpen, setCallChatOpen] = useState(false);
    const [unread, setUnread] = useState(0);

    // ── Tabs ────────────────────────────────────────────────────────────────
    const [phoneTab, setPhoneTab] = useState<PhoneTab>("patient");
    // Phone video calls: expanded fills the screen below the header so the patient is easier to see.
    const [videoExpanded, setVideoExpanded] = useState(false);
    const [deskTab, setDeskTab] = useState<DeskTab>("note");

    // ── Note (S, O, A autosave) ────────────────────────────────────────────
    const [note, setNote] = useState<NoteFields>({ subjective: "", objective: "", assessment: "", plan: "" });
    const [noteSaving, setNoteSaving] = useState(false);
    const [noteSavedAt, setNoteSavedAt] = useState<number | null>(null);
    const saveTimer = useRef<ReturnType<typeof setTimeout>>();

    // ── Plan, library, preview, trials ─────────────────────────────────────
    const [draft, setDraft] = useState<PlanDraftItem[]>([]);
    const [libraryOpen, setLibraryOpen] = useState(false);
    const [libraryFilter, setLibraryFilter] = useState<{ region?: string; maxDifficulty?: number }>({});
    const [preview, setPreview] = useState<Preview | null>(null);
    const [editItem, setEditItem] = useState<PlanDraftItem | null>(null);
    const [editForTrial, setEditForTrial] = useState(false);
    const [patientView, setPatientView] = useState<{ items: PlanDraftItem[]; confirm: boolean } | null>(null);
    const [trials, setTrials] = useState<Trial[]>([]);
    const [activeTrialId, setActiveTrialId] = useState<string | null>(null);
    const [sendingTrial, setSendingTrial] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [trialErr, setTrialErr] = useState<string | null>(null);
    const [feedbackAlert, setFeedbackAlert] = useState<Trial | null>(null);
    const seenDone = useRef<Set<string> | null>(null);
    const [sendingPlan, setSendingPlan] = useState(false);
    const [planSent, setPlanSent] = useState(false);
    const [planErr, setPlanErr] = useState<string | null>(null);
    const [referOpen, setReferOpen] = useState(false);

    const needLibrary = libraryOpen || phoneTab === "plan" || deskTab === "exercises" || draft.length > 0;
    const lib = useExerciseLibrary(needLibrary);
    const exById = useMemo(() => {
        const m = new Map<string, LibExercise>();
        lib.exercises.forEach(e => m.set(e.id, e));
        trials.forEach(t => { if (!m.has(t.exerciseId)) m.set(t.exerciseId, t.exercise); });
        return m;
    }, [lib.exercises, trials]);
    const inPlanIds = useMemo(() => new Set(draft.map(d => d.exerciseId)), [draft]);
    const activeTrial = trials.find(t => t.id === activeTrialId && t.status !== "CANCELLED") ?? null;

    // ── Load ────────────────────────────────────────────────────────────────
    useEffect(() => {
        fetch("/api/proxy/auth/me").then(r => (r.ok ? r.json() : null)).then((u: { id: string } | null) => { if (u) setMyId(u.id); }).catch(() => {});
        Promise.all([
            fetch(`/api/proxy/sessions/${id}/join`, { method: "POST" }).then(async r => {
                if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { message?: string }).message ?? "Could not join");
                return r.json() as Promise<JoinData>;
            }),
            fetch(`/api/proxy/sessions/${id}`).then(r => (r.ok ? (r.json() as Promise<SessionData>) : null)),
        ]).then(([j, s]) => {
            setJoin(j);
            if (j.mode === "AUDIO") setCameraOn(false);
            if (j.mode === "CHAT") { setPhoneTab("chat"); }
            if (s) setSession(s);
        }).catch(e => setError((e as Error).message));
    }, [id]);

    useEffect(() => {
        if (!join) return;
        fetch(`/api/proxy/sessions/${id}/notes`).then(r => (r.ok ? (r.json() as Promise<Partial<NoteFields> | null>) : null)).then(n => {
            if (n) setNote({ subjective: n.subjective ?? "", objective: n.objective ?? "", assessment: n.assessment ?? "", plan: n.plan ?? "" });
        }).catch(() => {});
    }, [join, id]);

    // Trials: polled every 5 s in every kind of session (video, audio, chat).
    useEffect(() => {
        if (!join) return;
        const poll = () => {
            if (document.visibilityState === "hidden") return;
            fetch(`/api/proxy/sessions/${id}/trials`).then(r => (r.ok ? (r.json() as Promise<Trial[]>) : [])).then(list => {
                const done = list.filter(t => t.status === "DONE");
                if (seenDone.current === null) seenDone.current = new Set(done.map(t => t.id));
                else {
                    const fresh = done.filter(t => !seenDone.current!.has(t.id));
                    fresh.forEach(t => seenDone.current!.add(t.id));
                    if (fresh.length) setFeedbackAlert(fresh[fresh.length - 1]!);
                }
                // Only re-render when something changed (this runs every 5 s during the call).
                setTrials(prev => (JSON.stringify(prev) === JSON.stringify(list) ? prev : list));
            }).catch(() => {});
        };
        poll();
        const t = setInterval(poll, 5000);
        return () => clearInterval(t);
    }, [join, id]);

    const saveNote = useCallback((n: NoteFields) => {
        setNoteSaving(true);
        fetch("/api/proxy/sessions/notes", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ appointmentId: id, ...n, outcomeMeasures: {} }),
        }).then(r => { if (r.ok) setNoteSavedAt(Date.now()); }).finally(() => setNoteSaving(false));
    }, [id]);

    function updateNote(field: keyof NoteFields, value: string) {
        const next = { ...note, [field]: value };
        setNote(next);
        clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => saveNote(next), 2000);
    }

    // ── Plan actions ────────────────────────────────────────────────────────
    function openPreview(ex: LibExercise, dose?: Dose) {
        const existing = draft.find(d => d.exerciseId === ex.id);
        setPreview({ ex, dose: dose ?? (existing ? { ...existing } : { ...DEFAULT_DOSE }) });
    }
    // Stable handler for the exercise library, so the list does not re-render when the page does.
    const openPreviewRef = useRef(openPreview);
    openPreviewRef.current = openPreview;
    const previewFromLibrary = useCallback((ex: LibExercise) => openPreviewRef.current(ex), []);

    function upsertDraft(ex: { id: string; name: string }, dose: Dose) {
        setPlanSent(false);
        setDraft(d => d.some(x => x.exerciseId === ex.id)
            ? d.map(x => (x.exerciseId === ex.id ? { ...x, ...dose } : x))
            : [...d, { exerciseId: ex.id, name: ex.name, ...dose }]);
    }

    function showPlanPanel() {
        if (isDesktop) setDeskTab("exercises"); else { setPhoneTab("plan"); setVideoExpanded(false); }
    }

    async function sendTrial(ex: LibExercise, dose: Dose) {
        setSendingTrial(true); setTrialErr(null);
        try {
            const r = await fetch(`/api/proxy/sessions/${id}/trials`, {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ exerciseId: ex.id, sets: dose.sets, reps: dose.reps, holdSeconds: dose.holdSeconds, ...(dose.notes.trim() && { note: dose.notes.trim() }) }),
            });
            const b = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error((b as { message?: string }).message ?? "Could not send the exercise");
            const t = b as Trial;
            setTrials(list => [...list, t]);
            setActiveTrialId(t.id);
            setPreview(null);
            setLibraryOpen(false);
            showPlanPanel();
        } catch (e) {
            setTrialErr((e as Error).message);
        } finally {
            setSendingTrial(false);
        }
    }

    async function cancelTrial() {
        if (!activeTrial) return;
        setCancelling(true);
        await fetch(`/api/proxy/sessions/${id}/trials/${activeTrial.id}/cancel`, { method: "POST" }).catch(() => {});
        setTrials(list => list.map(t => (t.id === activeTrial.id ? { ...t, status: "CANCELLED" } : t)));
        setActiveTrialId(null);
        setCancelling(false);
    }

    function trialDose(t: Trial): Dose {
        return { sets: t.sets ?? DEFAULT_DOSE.sets, reps: t.reps ?? DEFAULT_DOSE.reps, holdSeconds: t.holdSeconds ?? 0, frequency: "Daily", notes: t.note ?? "" };
    }

    async function sendPlan() {
        if (!session || draft.length === 0 || sendingPlan) return;
        setSendingPlan(true); setPlanErr(null);
        try {
            const r = await fetch("/api/proxy/programs", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    patientId: session.patientId,
                    startsAt: new Date().toISOString(),
                    items: draft.map(p => ({ exerciseId: p.exerciseId, sets: p.sets, reps: p.reps, holdSeconds: p.holdSeconds, frequency: p.frequency, ...(p.notes.trim() && { notes: p.notes.trim() }) })),
                }),
            });
            const b = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error((b as { message?: string }).message ?? "Could not send the plan");
            // Sending notifies the patient. It is separate from signing the note.
            await fetch(`/api/proxy/programs/${(b as { id: string }).id}/send`, { method: "POST" }).catch(() => {});
            setPlanSent(true);
            setPatientView(null);
        } catch (e) {
            setPlanErr((e as Error).message);
        } finally {
            setSendingPlan(false);
        }
    }

    async function onEnd() {
        setEnding(true);
        await fetch(`/api/proxy/sessions/${id}/end`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => {});
        router.push(`/pro/session/${id}/note`);
    }

    // ── Render: error / joining ────────────────────────────────────────────
    if (error) {
        return (
            <main style={{ display: "flex", minHeight: "100dvh", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center" }}>
                <div>
                    <h1 style={{ font: "700 18px 'Figtree',sans-serif" }}>Can&apos;t join right now</h1>
                    <p className="muted" style={{ marginTop: 8, fontSize: 15 }}>{error}</p>
                    <Link href="/pro/appointments" className="btn btn2" style={{ marginTop: 20 }}>Back to appointments</Link>
                </div>
            </main>
        );
    }
    if (!join) {
        return <main style={{ display: "flex", minHeight: "100dvh", alignItems: "center", justifyContent: "center" }}><p className="muted">Joining session…</p></main>;
    }

    const patientName = session?.patient?.user.name ?? "Patient";
    const firstName = patientName.split(" ")[0] ?? "";
    const mode = (session?.mode ?? join.mode) as string;
    const typeLabel = session ? (TYPE_LABEL[session.type] ?? session.type.charAt(0) + session.type.slice(1).toLowerCase()) : "Session";
    const length = session ? minutesBetween(session.startsAt, session.endsAt) : null;
    const left = <Countdown endsAt={join.appointment.endsAt} />;
    const total = fmtClock(new Date(join.appointment.endsAt).getTime() - new Date(join.appointment.startsAt).getTime());
    const intake = session?.intake ?? null;
    const flagged = intake?.triage?.level === "FLAG" || intake?.triage?.level === "IN_PERSON_REQUIRED";
    const savedText = <SavedText saving={noteSaving} savedAt={noteSavedAt} />;
    const modeChip = ["VIDEO", "AUDIO", "CHAT"].includes(mode) ? <ModeChip mode={mode as SessionMode} /> : <StatusChip>{mode === "HOME" ? "Home visit" : mode}</StatusChip>;
    const doneTrials = trials.filter(t => t.status === "DONE");

    // ── Pieces shared by phone and desktop ─────────────────────────────────
    const patientPanel = (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
            <div className="r-card" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>
                <div style={{ display: "flex", gap: 12, alignItems: "center", minWidth: 0 }}>
                    <span aria-hidden style={{ width: 44, height: 44, borderRadius: "50%", flex: "none", display: "flex", alignItems: "center", justifyContent: "center", background: "#e6f4e1", color: "#0f5a08", font: "700 16px 'Figtree',sans-serif" }}>{initials(patientName)}</span>
                    <div style={{ minWidth: 0 }}>
                        <div style={{ font: "700 17px 'Figtree',sans-serif", overflowWrap: "anywhere" }}>{patientName}</div>
                        <div className="muted" style={{ font: "400 14px 'Figtree',sans-serif" }}>
                            {[age(session?.patient?.dob), session?.patient?.sex, session?.patient?.location].filter(v => v !== null && v !== undefined && v !== "").join(" · ") || "No details yet"}
                        </div>
                    </div>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <StatusChip>{typeLabel}</StatusChip>
                    <StatusChip>{mode === "VIDEO" ? "Video" : mode === "AUDIO" ? "Audio" : mode === "CHAT" ? "Chat" : mode}{length ? ` · ${length} min` : ""}</StatusChip>
                </div>
            </div>
            {flagged && (
                <div role="note" style={{ display: "flex", gap: 10, padding: "12px 14px", borderRadius: 16, background: "#fdf1d8", border: "1px solid #ecd9a8", color: "#7a4f00" }}>
                    <AlertTriangle size={20} strokeWidth={2} aria-hidden style={{ flex: "none", marginTop: 1 }} />
                    <div style={{ font: "400 15px/1.4 'Figtree',sans-serif" }}>
                        <b style={{ display: "block", fontSize: 14 }}>Flag from intake</b>
                        {intake?.triage?.level === "IN_PERSON_REQUIRED" ? "In-person care may be needed. Check red flags." : "Check for red flags before you start."}
                    </div>
                </div>
            )}
            <div className="r-card">
                {intake ? (
                    <>
                        <div className="r-label">Reason for visit</div>
                        <p style={{ font: "400 16px/1.45 'Figtree',sans-serif", margin: 0, overflowWrap: "anywhere" }}>{intake.complaint}</p>
                        <dl style={{ margin: "10px 0 0" }}>
                            {[["Pain now", `${intake.painScore} / 10`], ["Body region", intake.bodyRegion]].map(([k, v]) => (
                                <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 0", borderTop: "1px solid var(--line)", font: "400 15px 'Figtree',sans-serif" }}>
                                    <dt className="muted">{k}</dt><dd style={{ margin: 0, fontWeight: 700, textAlign: "right" }}>{v}</dd>
                                </div>
                            ))}
                        </dl>
                    </>
                ) : <p className="muted" style={{ margin: 0, font: "400 15px 'Figtree',sans-serif" }}>No intake form completed yet.</p>}
            </div>
            {doneTrials.length > 0 && (
                <div className="r-card">
                    <div className="r-label">Tried this session</div>
                    {doneTrials.map(t => (
                        <div key={t.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 0", borderTop: "1px solid var(--line)", font: "400 14px 'Figtree',sans-serif", flexWrap: "wrap" }}>
                            <b style={{ fontWeight: 600 }}>{t.exercise.name}</b>
                            <span className="muted">{t.feel ? TRIAL_RATING_LABELS[t.feel].label : ""}{t.painScore !== null ? ` · pain ${t.painScore}/10` : ""}</span>
                        </div>
                    ))}
                </div>
            )}
            {session && <Link href={`/pro/patients/${session.patientId}`} className="btn btn2 r-btn-block">Open full record</Link>}
            <button type="button" className="btn btn2 r-btn-block" onClick={() => setReferOpen(true)}>Refer to a specialist</button>
        </div>
    );

    const noteFields = (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
            {([["subjective", "S · Subjective", "Patient's report, symptoms"], ["objective", "O · Objective", "Observed movement, tests"], ["assessment", "A · Assessment", "Diagnosis and reasoning"]] as const).map(([f, label, ph]) => (
                <div key={f}>
                    <label className="r-label" htmlFor={`note-${f}`}>{label}</label>
                    <textarea id={`note-${f}`} className="r-textarea" value={note[f]} placeholder={ph} onChange={e => updateNote(f, e.target.value)} />
                </div>
            ))}
            <p role="status" style={{ margin: 0, font: "500 13px 'Figtree',sans-serif", color: noteSavedAt && !noteSaving ? "#0f5a08" : "#4f6478" }}>{savedText}</p>
            <Link href={`/pro/session/${id}/note`} className="btn btn2 r-btn-block">Add P and sign the note</Link>
        </div>
    );

    const trialBlock = activeTrial && (
        <TrialPanel trial={activeTrial} patientFirstName={firstName} cancelling={cancelling} onCancel={() => void cancelTrial()}
            onAddToPlan={() => { upsertDraft(activeTrial.exercise, trialDose(activeTrial)); setActiveTrialId(null); }}
            onEditDose={() => { setEditForTrial(true); setEditItem({ exerciseId: activeTrial.exerciseId, name: activeTrial.exercise.name, ...trialDose(activeTrial) }); }}
            onEasier={() => {
                setLibraryFilter({ region: activeTrial.exercise.region, maxDifficulty: activeTrial.exercise.difficulty });
                setActiveTrialId(null);
                setLibraryOpen(true);
            }}
            onSendAgain={() => openPreview(exById.get(activeTrial.exerciseId) ?? activeTrial.exercise, trialDose(activeTrial))}
            onSkip={() => setActiveTrialId(null)} />
    );

    const planHeader = (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <h2 style={{ font: "700 18px 'Figtree',sans-serif", margin: 0 }}>Exercise plan</h2>
            {draft.length > 0 && <StatusChip>{draft.length} exercise{draft.length === 1 ? "" : "s"} · {planSent ? "sent" : "draft"}</StatusChip>}
        </div>
    );

    const planList = (
        <div className="r-card" style={{ paddingTop: 4, paddingBottom: 4 }}>
            <PlanList items={draft} empty="No exercises in the plan yet."
                onEdit={i => { setEditForTrial(false); setEditItem(i); }}
                onPreview={i => { const ex = exById.get(i.exerciseId); if (ex) openPreview(ex, i); }} />
        </div>
    );

    const planActions = (
        <>
            <button type="button" className="btn btn2" disabled={draft.length === 0} onClick={() => setPatientView({ items: draft, confirm: true })}>Preview as patient</button>
            <button type="button" className="btn" disabled={draft.length === 0 || sendingPlan || planSent} onClick={() => void sendPlan()}>
                {sendingPlan ? "Sending…" : planSent ? "Plan sent" : "Send plan"}
            </button>
        </>
    );

    const planMessages = (
        <>
            {trialErr && <p role="alert" style={{ margin: 0, color: "#8f1d1d", font: "500 14px 'Figtree',sans-serif" }}>{trialErr}</p>}
            {planErr && <p role="alert" style={{ margin: 0, color: "#8f1d1d", font: "500 14px 'Figtree',sans-serif" }}>{planErr}</p>}
            {planSent && <p role="status" style={{ margin: 0, padding: "10px 12px", borderRadius: 10, background: "#e6f4e1", color: "#0f5a08", font: "500 14px 'Figtree',sans-serif" }}>Plan sent. {firstName || "The patient"} has been notified.</p>}
        </>
    );

    const callChatPanel = (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12, justifyItems: "center", textAlign: "center", padding: "24px 8px" }}>
            <p style={{ margin: 0, font: "600 16px 'Figtree',sans-serif" }}>In-call chat</p>
            <p className="muted" style={{ margin: 0, font: "400 15px 'Figtree',sans-serif" }}>Messages typed here go to {firstName || "the patient"} inside the call.</p>
            <button type="button" className="btn btn2" aria-pressed={callChatOpen} onClick={() => { setCallChatOpen(v => !v); setUnread(0); }}>
                {callChatOpen ? "Hide in-call chat" : "Open in-call chat"}
            </button>
        </div>
    );

    // ── Overlays (sheets) shared by phone and desktop ──────────────────────
    const overlays = (
        <>
            <BottomSheet open={libraryOpen} onClose={() => { setLibraryOpen(false); setLibraryFilter({}); }}
                title={libraryFilter.maxDifficulty !== undefined ? "Try an easier version" : "Add exercise"}>
                <ExerciseLibrary key={`${libraryFilter.region ?? ""}-${libraryFilter.maxDifficulty ?? ""}`} exercises={lib.exercises} loaded={lib.loaded} error={lib.error}
                    initialRegion={libraryFilter.region} maxDifficulty={libraryFilter.maxDifficulty} inPlanIds={inPlanIds}
                    onPreview={previewFromLibrary} />
            </BottomSheet>

            <ExercisePreviewSheet ex={preview?.ex ?? null} open={!!preview} onClose={() => setPreview(null)}
                dose={preview?.dose ?? DEFAULT_DOSE} onDoseChange={d => setPreview(p => (p ? { ...p, dose: d } : p))}
                actions={preview && (
                    <>
                        <button type="button" className="btn btn2 trial-send" style={{ flexBasis: "100%" }} disabled={sendingTrial || !!activeTrial}
                            title={activeTrial ? "Wait for the current exercise's feedback, or cancel it" : undefined}
                            onClick={() => void sendTrial(preview.ex, preview.dose)}>
                            {sendingTrial ? "Sending…" : "Send to patient to try first"}
                        </button>
                        <button type="button" className="btn btn2" onClick={() => setPatientView({ items: [{ exerciseId: preview.ex.id, name: preview.ex.name, ...preview.dose }], confirm: false })}>Patient view</button>
                        <button type="button" className="btn" onClick={() => { upsertDraft(preview.ex, preview.dose); setPreview(null); setLibraryOpen(false); setLibraryFilter({}); showPlanPanel(); }}>
                            {inPlanIds.has(preview.ex.id) ? "Update plan" : "Add to plan"}
                        </button>
                    </>
                )} />

            <ExerciseEditSheet item={editItem} open={!!editItem} onClose={() => setEditItem(null)}
                saveLabel={editForTrial ? "Save and add to plan" : "Save changes"}
                onPreview={editItem && !editForTrial ? () => { const ex = exById.get(editItem.exerciseId); const it = editItem; setEditItem(null); if (ex) openPreview(ex, it); } : undefined}
                onRemove={editItem && !editForTrial ? () => { setDraft(d => d.filter(x => x.exerciseId !== editItem.exerciseId)); setEditItem(null); setPlanSent(false); } : undefined}
                onSave={dose => {
                    if (editItem) upsertDraft({ id: editItem.exerciseId, name: editItem.name }, dose);
                    if (editForTrial) setActiveTrialId(null);
                    setEditItem(null);
                }} />

            <PatientViewSheet open={!!patientView} onClose={() => setPatientView(null)} items={patientView?.items ?? []} exercises={exById}
                fromName={session?.physio?.user.name} confirming={sendingPlan}
                onConfirm={patientView?.confirm && !planSent ? () => void sendPlan() : undefined} />

            <ReferSheet open={referOpen} onClose={() => setReferOpen(false)} patientId={session?.patientId ?? null} />

            {feedbackAlert && (
                <div role="status" className="sess-toast">
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ font: "700 15px 'Figtree',sans-serif" }}>{firstName || "Patient"} tried {feedbackAlert.exercise.name}</div>
                        <div style={{ font: "400 14px 'Figtree',sans-serif", opacity: .9, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {[feedbackAlert.feel ? TRIAL_RATING_LABELS[feedbackAlert.feel].label : null, feedbackAlert.painScore !== null ? `pain ${feedbackAlert.painScore}/10` : null].filter(Boolean).join(" · ")}
                        </div>
                    </div>
                    <button type="button" className="btn btn2 r-btn-sm" onClick={() => { setActiveTrialId(feedbackAlert.id); setFeedbackAlert(null); showPlanPanel(); }}>View</button>
                    <button type="button" className="r-icon-btn" style={{ color: "#fff" }} aria-label="Dismiss" onClick={() => setFeedbackAlert(null)}>×</button>
                </div>
            )}
        </>
    );

    const callControls = (onDark: boolean) => (
        <div className={onDark ? "sess-ctl-row sess-ctl-dark" : "sess-ctl-row"}>
            <button type="button" className={`sess-ctl${!micOn ? " sess-ctl-off" : ""}`} aria-pressed={!micOn} aria-label={micOn ? "Mute microphone" : "Unmute microphone"} onClick={() => setMicOn(v => !v)}>
                {micOn ? <Mic size={20} strokeWidth={2} aria-hidden /> : <MicOff size={20} strokeWidth={2} aria-hidden />}
            </button>
            {join.mode === "VIDEO" && (
                <>
                    <button type="button" className={`sess-ctl${!cameraOn ? " sess-ctl-off" : ""}`} aria-pressed={!cameraOn} aria-label={cameraOn ? "Turn camera off" : "Turn camera on"} onClick={() => setCameraOn(v => !v)}>
                        {cameraOn ? <Video size={20} strokeWidth={2} aria-hidden /> : <VideoOff size={20} strokeWidth={2} aria-hidden />}
                    </button>
                    <button type="button" className={`sess-ctl${shareOn ? " sess-ctl-on" : ""}`} aria-pressed={shareOn} aria-label={shareOn ? "Stop sharing screen" : "Share screen"} onClick={() => setShareOn(v => !v)}>
                        <MonitorUp size={20} strokeWidth={2} aria-hidden />
                    </button>
                </>
            )}
        </div>
    );

    const media = join.mode === "CHAT" ? null : join.mode === "AUDIO" ? (
        <AudioCallFrame url={join.roomUrl} token={join.token} micOn={micOn} chatOpen={callChatOpen} onUnreadMessage={() => setUnread(c => c + 1)} remoteName={patientName} />
    ) : (
        <DailyCallFrame url={join.roomUrl} token={join.token} micOn={micOn} cameraOn={cameraOn} screenShareOn={shareOn}
            onScreenShareStop={() => setShareOn(false)} chatOpen={callChatOpen} onUnreadMessage={() => setUnread(c => c + 1)}
            fit={videoExpanded && !isDesktop ? "contain" : "cover"} />
    );

    // ══════════════════════════════════════════════════════════════════════
    // DESKTOP (1024px and up): 290px patient | media or chat | 380px tabs
    // ══════════════════════════════════════════════════════════════════════
    if (isDesktop) {
        const deskTabs = join.mode === "CHAT"
            ? [{ key: "note" as const, label: "Note" }, { key: "exercises" as const, label: draft.length ? `Exercises (${draft.length})` : "Exercises" }]
            : [{ key: "note" as const, label: "Note" }, { key: "exercises" as const, label: draft.length ? `Exercises (${draft.length})` : "Exercises" }, { key: "chat" as const, label: unread ? `Chat (${unread})` : "Chat" }];
        return (
            <div className="sess-root">
                <div className="brand-strip" />
                <header className="sess-dhead">
                    <Link href="/pro/appointments" className="r-back"><ArrowLeft size={18} strokeWidth={2} aria-hidden /> Appointments</Link>
                    <span aria-hidden style={{ width: 1, height: 28, background: "var(--line)" }} />
                    <h1 style={{ font: "700 20px 'Figtree',sans-serif", margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{patientName}</h1>
                    <StatusChip>{typeLabel}</StatusChip>
                    {modeChip}
                    <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 16 }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, font: "400 15px 'Figtree',sans-serif" }}>
                            <Clock size={20} strokeWidth={2} aria-hidden /><b style={{ fontVariantNumeric: "tabular-nums" }}>{left}</b><span className="muted">left of {total}</span>
                        </span>
                        <button type="button" className="btn btn3" onClick={() => void onEnd()} disabled={ending} style={{ minHeight: 44 }}>{ending ? "Ending…" : "End session"}</button>
                    </div>
                </header>
                <div className="sess-dbody">
                    <aside className="sess-dleft" aria-label="Patient">{patientPanel}</aside>
                    <main className="sess-dcenter">
                        {join.mode === "CHAT" ? (
                            <div className="r-card" style={{ padding: 0, overflow: "hidden", flex: 1, minHeight: 0, display: "flex" }}>
                                <SessionChat threadId={join.threadId} myId={myId} onSendExercise={() => { setDeskTab("exercises"); }} />
                            </div>
                        ) : (
                            <>
                                <div className="sess-dmedia">{media}<div className="sess-dmedia-ctl">{callControls(true)}</div></div>
                            </>
                        )}
                    </main>
                    <aside className="sess-dright" aria-label="Session tools">
                        <ContentTabs label="Session tools" tabs={deskTabs} active={deskTab} onChange={setDeskTab} fill idPrefix="dtab" />
                        <div className="sess-dpanel" role="tabpanel" id={`dtab-panel-${deskTab}`} aria-labelledby={`dtab-${deskTab}`}>
                            {deskTab === "note" && noteFields}
                            {deskTab === "chat" && callChatPanel}
                            {deskTab === "exercises" && (
                                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
                                    {trialBlock}
                                    {planHeader}
                                    {planList}
                                    {planMessages}
                                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }} className="sess-plan-actions">{planActions}</div>
                                    <div>
                                        <h3 style={{ font: "700 15px 'Figtree',sans-serif", margin: "6px 0 10px" }}>Add from the library</h3>
                                        <ExerciseLibrary exercises={lib.exercises} loaded={lib.loaded} error={lib.error} inPlanIds={inPlanIds}
                                            searchLabel="Search library to add" onPreview={previewFromLibrary} />
                                    </div>
                                </div>
                            )}
                        </div>
                    </aside>
                </div>
                {overlays}
            </div>
        );
    }

    // ══════════════════════════════════════════════════════════════════════
    // PHONE AND TABLET (below 1024px)
    // ══════════════════════════════════════════════════════════════════════
    const phoneTabs = join.mode === "CHAT"
        ? [{ key: "chat" as const, label: "Chat" }, { key: "patient" as const, label: "Patient" }, { key: "note" as const, label: "Note" }, { key: "plan" as const, label: "Plan" }]
        : [{ key: "patient" as const, label: "Patient" }, { key: "note" as const, label: "Note" }, { key: "plan" as const, label: draft.length ? `Plan (${draft.length})` : "Plan" },
            { key: "chat" as const, label: unread && phoneTab !== "chat" ? `Chat (${unread})` : "Chat" }];

    return (
        <div className="sess-root" style={vh ? { height: vh, bottom: "auto" } : undefined}>
            <div className="brand-strip" />
            <header className="sess-mhead">
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                        <h1 style={{ font: "700 17px 'Figtree',sans-serif", margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{patientName}</h1>
                        {modeChip}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2, font: "400 14px 'Figtree',sans-serif" }} className="muted">
                        <Clock size={16} strokeWidth={2} aria-hidden /><b style={{ color: "var(--navy)", fontVariantNumeric: "tabular-nums" }}>{left}</b> left of {total}
                    </div>
                </div>
                <button type="button" className="btn btn3" onClick={() => void onEnd()} disabled={ending} style={{ minHeight: 44, padding: "0 14px", flex: "none" }}>{ending ? "Ending…" : "End session"}</button>
            </header>

            {join.mode === "VIDEO" || join.mode === "HOME" ? (
                <div className={`sess-mvideo${videoExpanded ? " sess-mvideo-big" : ""}`} onDoubleClick={() => setVideoExpanded(v => !v)}>
                    {media}
                    <button type="button" className="sess-mvideo-size" aria-pressed={videoExpanded}
                        aria-label={videoExpanded ? "Collapse video" : "Expand video"} onClick={() => setVideoExpanded(v => !v)}>
                        {videoExpanded ? <Minimize2 size={20} strokeWidth={2} aria-hidden /> : <Maximize2 size={20} strokeWidth={2} aria-hidden />}
                    </button>
                    <div className="sess-mvideo-ctl">{callControls(true)}</div>
                </div>
            ) : join.mode === "AUDIO" ? (
                <div className="sess-maudio">
                    <div style={{ flex: 1, minHeight: 0 }}>{media}</div>
                    <div className="sess-maudio-ctl">
                        <span style={{ font: "500 14px 'Figtree',sans-serif", color: "#cfe3ee" }}>Audio call · connected</span>
                        <div className="sess-ctl-row sess-ctl-dark">
                            <button type="button" className={`sess-ctl${!micOn ? " sess-ctl-off" : ""}`} aria-pressed={!micOn} aria-label={micOn ? "Mute microphone" : "Unmute microphone"} onClick={() => setMicOn(v => !v)}>
                                {micOn ? <Mic size={20} strokeWidth={2} aria-hidden /> : <MicOff size={20} strokeWidth={2} aria-hidden />}
                            </button>
                            <button type="button" className="sess-ctl" aria-label="Open chat" onClick={() => { setPhoneTab("chat"); setUnread(0); }}>
                                <span aria-hidden style={{ font: "700 13px 'Figtree',sans-serif" }}>Chat</span>
                            </button>
                        </div>
                    </div>
                </div>
            ) : null}

            {/* Kept mounted while the video is expanded so nothing typed is lost. */}
            <div className={videoExpanded ? "sess-mhidden" : "sess-mcontents"}>
            <ContentTabs label="Session panels" tabs={phoneTabs} active={phoneTab} fill idPrefix="mtab"
                onChange={t => { setPhoneTab(t); if (t === "chat") setUnread(0); }} />

            {phoneTab === "chat" && join.mode === "CHAT" ? (
                <div className="sess-mchat" role="tabpanel" id="mtab-panel-chat" aria-labelledby="mtab-chat">
                    <SessionChat threadId={join.threadId} myId={myId} onSendExercise={() => setLibraryOpen(true)} />
                </div>
            ) : (
                <div className="sess-mpanel" role="tabpanel" id={`mtab-panel-${phoneTab}`} aria-labelledby={`mtab-${phoneTab}`}>
                    {phoneTab === "patient" && <div className="sess-mpad">{patientPanel}</div>}
                    {phoneTab === "note" && <div className="sess-mpad">{noteFields}</div>}
                    {phoneTab === "chat" && <div className="sess-mpad">{callChatPanel}</div>}
                    {phoneTab === "plan" && (
                        <>
                            <div className="sess-mpad" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
                                {trialBlock}
                                {planHeader}
                                {planList}
                                <button type="button" className="r-btn-dashed" onClick={() => { setLibraryFilter({}); setLibraryOpen(true); }}>
                                    <Plus size={20} strokeWidth={2} aria-hidden /> Add exercise
                                </button>
                                <p className="muted" style={{ margin: 0, font: "400 14px/1.45 'Figtree',sans-serif" }}>
                                    Tap Preview to see any exercise as the patient will. Tap a row to edit sets and reps.
                                </p>
                                {planMessages}
                            </div>
                            <StickyActionBar>{planActions}</StickyActionBar>
                        </>
                    )}
                </div>
            )}
            </div>
            {overlays}
        </div>
    );
}
