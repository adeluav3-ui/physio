"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, Plus } from "lucide-react";
import { frequencyLabel } from "@physio/shared";
import { BottomSheet, ContentTabs, StatusChip, StickyActionBar, type StatusTone } from "@physio/ui";
import {
    DEFAULT_DOSE, ExerciseEditSheet, ExerciseLibrary, ExercisePreviewSheet, PatientViewSheet, PlanList,
    useExerciseLibrary, type Dose, type LibExercise, type PlanDraftItem,
} from "@/components/exercise-plan";

// ── Types ──────────────────────────────────────────────────────────────────

type TriageResult = {
    id: string;
    level: "GREEN" | "FLAG" | "IN_PERSON_REQUIRED";
    reasons: string[];
};

type Intake = {
    id: string;
    complaint: string;
    bodyRegion: string;
    onset: string;
    painScore: number;
    history: string | null;
    medications: string | null;
    redFlagAnswers: { questionId: string; answer: boolean }[];
    createdAt: string;
    triage: TriageResult | null;
};

type PatientProfile = {
    id: string;
    name: string;
    email: string;
    patientProfile: {
        dob: string | null;
        sex: string | null;
        location: string | null;
        emergencyContact: string | null;
    } | null;
};

type SessionNote = {
    id: string;
    subjective: string; objective: string; assessment: string; plan: string;
    signedAt: string | null; createdAt: string;
    addenda: { id: string; body: string; addedAt: string }[];
    appointment: { id: string; startsAt: string };
};

type PatientSummaryDoc = {
    id: string; body: string; approvedAt: string | null;
    appointment: { id: string; startsAt: string };
};

type Appointment = {
    id: string; startsAt: string; endsAt: string; status: string; mode: string; type: string;
};

type Referral = {
    id: string; toDiscipline: string; reason: string; urgency: string; status: string;
    summary: string | null; declineReason: string | null;
    receiver: { user: { name: string } } | null;
};

type ExerciseFeedback = {
    id: string; sentAt: string; feel: "easy" | "okay" | "painful" | null; painScore: number | null;
    feedbackNote: string | null; feedbackAt: string | null;
    exercise: { id: string; name: string };
    appointment: { id: string; startsAt: string };
};

type Chart = {
    profile: PatientProfile;
    latestIntake: Intake | null;
    appointments: Appointment[];
    referrals: Referral[];
    exerciseFeedback?: ExerciseFeedback[];
};

type ProgramItem = {
    id: string; sets: number | null; reps: number | null; holdSeconds: number | null; frequency: string; notes?: string | null;
    exercise: { id: string; name: string };
};
type Program = { id: string; startsAt: string; items: ProgramItem[] };

// ── Helpers ────────────────────────────────────────────────────────────────

const LAGOS = "Africa/Lagos";

const MODE_LABEL: Record<string, string> = { VIDEO: "Video", AUDIO: "Audio", CHAT: "Chat", HOME: "Home visit" };
const TYPE_LABEL: Record<string, string> = { ASSESSMENT: "Assessment", FOLLOW_UP: "Follow-up", FIRST_CONSULT: "First consultation" };

const FEEL: Record<string, { label: string; tone: StatusTone }> = {
    easy: { label: "Easy", tone: "ok" },
    okay: { label: "OK", tone: "warn" },
    painful: { label: "Painful", tone: "danger" },
};

function ageYears(dob: string | null | undefined): number | null {
    if (!dob) return null;
    return Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
}

function lagosDay(d: Date) {
    return d.toLocaleDateString("en-CA", { timeZone: LAGOS });
}

/** "Today · 10:00" or "Mon 14 Dec 2026 · 10:00", in Lagos time. */
function whenLabel(iso: string) {
    const d = new Date(iso);
    const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: LAGOS });
    if (lagosDay(d) === lagosDay(new Date())) return `Today · ${time}`;
    return `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: LAGOS })} · ${time}`;
}

function dateLabel(iso: string) {
    return new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: LAGOS });
}

function statusTone(status: string): StatusTone {
    if (status === "COMPLETED") return "ok";
    if (status === "CANCELLED" || status === "NO_SHOW") return "danger";
    if (status === "IN_PROGRESS") return "ok";
    return "info";
}

function sentence(s: string) {
    const t = s.replace(/_/g, " ").toLowerCase();
    return t.charAt(0).toUpperCase() + t.slice(1);
}

function toDraft(items: ProgramItem[]): PlanDraftItem[] {
    return items.map(i => ({
        itemId: i.id,
        exerciseId: i.exercise.id,
        name: i.exercise.name,
        sets: i.sets ?? DEFAULT_DOSE.sets,
        reps: i.reps ?? DEFAULT_DOSE.reps,
        holdSeconds: i.holdSeconds ?? 0,
        frequency: frequencyLabel(i.frequency) || "Daily",
        notes: i.notes ?? "",
    }));
}

function sameDose(a: PlanDraftItem, b: PlanDraftItem) {
    return a.sets === b.sets && a.reps === b.reps && a.holdSeconds === b.holdSeconds && a.frequency === b.frequency && a.notes.trim() === b.notes.trim();
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
    const r = await fetch(url, { credentials: "include", ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((body as { message?: string }).message ?? `Request failed (${r.status})`);
    return body as T;
}

const TABS = [
    { key: "overview", label: "Overview" },
    { key: "notes", label: "SOAP notes" },
    { key: "program", label: "Program" },
    { key: "intake", label: "Intake" },
    { key: "referrals", label: "Referrals" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

type Preview = { ex: LibExercise; dose: Dose };

// ── Page ───────────────────────────────────────────────────────────────────

export default function PatientRecordPage() {
    const { id: patientId } = useParams<{ id: string }>();
    const router = useRouter();
    const [tab, setTab] = useState<TabKey>("overview");
    const [chart, setChart] = useState<Chart | null>(null);
    const [program, setProgram] = useState<Program | null>(null);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [openingThread, setOpeningThread] = useState(false);
    const [notes, setNotes] = useState<SessionNote[] | null>(null);
    const [docs, setDocs] = useState<PatientSummaryDoc[] | null>(null);

    // Program editing: changes stay local until "Save and send".
    const [draft, setDraft] = useState<PlanDraftItem[]>([]);
    const [libraryOpen, setLibraryOpen] = useState(false);
    const [preview, setPreview] = useState<Preview | null>(null);
    const [editItem, setEditItem] = useState<PlanDraftItem | null>(null);
    const [patientView, setPatientView] = useState<PlanDraftItem[] | null>(null);
    const [saving, setSaving] = useState(false);
    const [saveErr, setSaveErr] = useState<string | null>(null);
    const [savedMsg, setSavedMsg] = useState(false);

    const lib = useExerciseLibrary(tab === "program");
    // Only clinically reviewed exercises can be added to a patient's programme (the API refuses others).
    const reviewed = useMemo(() => lib.exercises.filter(e => e.clinicalReview), [lib.exercises]);
    const exById = useMemo(() => new Map(lib.exercises.map(e => [e.id, e])), [lib.exercises]);
    const inPlanIds = useMemo(() => new Set(draft.map(d => d.exerciseId)), [draft]);
    const savedDraft = useMemo(() => toDraft(program?.items ?? []), [program]);
    const dirty = useMemo(() => {
        if (savedDraft.length !== draft.length) return true;
        return draft.some((d, i) => { const s = savedDraft[i]; return !s || s.exerciseId !== d.exerciseId || !sameDose(s, d); });
    }, [draft, savedDraft]);

    useEffect(() => {
        async function load() {
            try {
                const chartRes = await fetch(`/api/proxy/patients/${patientId}/chart`, { credentials: "include" });
                if (!chartRes.ok) {
                    const body = await chartRes.json().catch(() => ({}));
                    const code = (body as { code?: string }).code;
                    if (code === "FORBIDDEN" || chartRes.status === 403) {
                        setFetchError("You don't have an appointment with this patient yet.");
                    } else if (chartRes.status === 404) {
                        setFetchError("Patient not found.");
                    } else {
                        setFetchError(`Could not load patient record (${chartRes.status}). The API may still be deploying — try refreshing in a moment.`);
                    }
                    return;
                }
                const [chartData, progs] = await Promise.all([
                    chartRes.json() as Promise<Chart>,
                    fetch(`/api/proxy/programs/patient/${patientId}`, { credentials: "include" }).then(r => (r.ok ? r.json() : [])) as Promise<Program[]>,
                ]);
                setChart(chartData);
                const current = progs?.[0] ?? null;
                setProgram(current);
                setDraft(toDraft(current?.items ?? []));
            } catch (e) {
                setFetchError(`Network error: ${(e as Error).message}`);
            } finally { setLoading(false); }
        }
        void load();
    }, [patientId]);

    useEffect(() => {
        if (tab === "notes" && notes === null) {
            fetch(`/api/proxy/patients/${patientId}/notes`, { credentials: "include" })
                .then(r => (r.ok ? r.json() : []))
                .then((data: SessionNote[]) => setNotes(data))
                .catch(() => setNotes([]));
        }
        if (tab === "notes" && docs === null) {
            fetch(`/api/proxy/patients/${patientId}/documents`, { credentials: "include" })
                .then(r => (r.ok ? r.json() : []))
                .then((data: PatientSummaryDoc[]) => setDocs(data))
                .catch(() => setDocs([]));
        }
    }, [tab, patientId, notes, docs]);

    async function openThread() {
        setOpeningThread(true);
        try {
            const thread = await apiJson<{ id: string }>("/api/proxy/threads", { method: "POST", body: JSON.stringify({ recipientId: patientId }) });
            router.push(`/pro/messages/${thread.id}`);
        } catch { /* stay on the page */ }
        finally { setOpeningThread(false); }
    }

    // ── Program actions ─────────────────────────────────────────────────────
    function openPreview(ex: LibExercise, dose?: Dose) {
        const existing = draft.find(d => d.exerciseId === ex.id);
        setPreview({ ex, dose: dose ?? (existing ? { ...existing } : { ...DEFAULT_DOSE }) });
    }

    function upsertDraft(ex: { id: string; name: string }, dose: Dose) {
        setSavedMsg(false);
        setDraft(d => d.some(x => x.exerciseId === ex.id)
            ? d.map(x => (x.exerciseId === ex.id ? { ...x, ...dose } : x))
            : [...d, { exerciseId: ex.id, name: ex.name, ...dose }]);
    }

    async function saveAndSend() {
        if (draft.length === 0 || saving) return;
        setSaving(true); setSaveErr(null);
        const body = (d: PlanDraftItem) => ({ sets: d.sets, reps: d.reps, holdSeconds: d.holdSeconds, frequency: d.frequency, ...(d.notes.trim() && { notes: d.notes.trim() }) });
        try {
            let programId = program?.id;
            if (!programId) {
                const created = await apiJson<Program>("/api/proxy/programs", {
                    method: "POST",
                    body: JSON.stringify({ patientId, startsAt: new Date().toISOString(), items: draft.map(d => ({ exerciseId: d.exerciseId, ...body(d) })) }),
                });
                programId = created.id;
            } else {
                const kept = new Set(draft.map(d => d.itemId).filter(Boolean));
                for (const item of program?.items ?? []) {
                    if (!kept.has(item.id)) await apiJson(`/api/proxy/programs/${programId}/items/${item.id}`, { method: "DELETE" });
                }
                for (const d of draft) {
                    if (!d.itemId) {
                        await apiJson(`/api/proxy/programs/${programId}/items`, { method: "POST", body: JSON.stringify({ exerciseId: d.exerciseId, ...body(d) }) });
                        continue;
                    }
                    const before = savedDraft.find(s => s.itemId === d.itemId);
                    if (before && !sameDose(before, d)) {
                        await apiJson(`/api/proxy/programs/${programId}/items/${d.itemId}`, {
                            method: "PATCH",
                            body: JSON.stringify({ sets: d.sets, reps: d.reps, holdSeconds: d.holdSeconds, frequency: d.frequency, notes: d.notes.trim() || null }),
                        });
                    }
                }
            }
            await apiJson(`/api/proxy/programs/${programId}/send`, { method: "POST" });
            const fresh = await apiJson<Program>(`/api/proxy/programs/${programId}`);
            setProgram(fresh);
            setDraft(toDraft(fresh.items));
            setSavedMsg(true);
            setPatientView(null);
        } catch (e) {
            setSaveErr((e as Error).message);
        } finally {
            setSaving(false);
        }
    }

    if (loading) return (
        <div style={{ display: "flex", minHeight: "60dvh", alignItems: "center", justifyContent: "center" }}>
            <div className="muted" style={{ font: "400 15px 'Figtree',sans-serif" }}>Loading patient record…</div>
        </div>
    );

    if (fetchError) return (
        <div style={{ maxWidth: "520px", margin: "40px auto", padding: "0 4px" }}>
            <div className="card" style={{ background: "var(--danger-bg)", borderColor: "var(--danger-bg)" }}>
                <div style={{ font: "700 16px 'Figtree',sans-serif", color: "var(--danger-text)", marginBottom: "8px" }}>Could not load patient record</div>
                <div style={{ font: "400 15px 'Figtree',sans-serif", color: "var(--danger-text)" }}>{fetchError}</div>
            </div>
            <button type="button" className="btn btn2" style={{ marginTop: "16px" }} onClick={() => window.location.reload()}>Try again</button>
        </div>
    );

    const p = chart?.profile;
    const pp = p?.patientProfile;
    const intake = chart?.latestIntake ?? null;
    const triage = intake?.triage ?? null;
    const age = ageYears(pp?.dob);
    const meta = [age !== null ? String(age) : "", pp?.sex ?? "", pp?.location ?? ""].filter(Boolean).join(" · ");
    const initials = (p?.name ?? "?").split(/\s+/).map(w => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
    const appointments = chart?.appointments ?? [];
    const sessionAppt = appointments.find(a => a.status === "IN_PROGRESS" || a.status === "CONFIRMED") ?? appointments[0];
    const yesFlags = intake?.redFlagAnswers?.filter(a => a.answer) ?? [];
    const flagged = !!triage && triage.level !== "GREEN";
    const firstName = p?.name?.split(" ")[0] ?? "the patient";

    // ── Header ──────────────────────────────────────────────────────────────
    const header = (
        <div className="rec-head">
            <Link href="/pro/patients" className="rec-back only-phone-flex" aria-label="Back to patients">
                <ChevronLeft size={22} strokeWidth={2} aria-hidden />
            </Link>
            <div className="rec-avatar only-desktop-flex" aria-hidden>{initials}</div>
            <div className="rec-head-text">
                <h1>{p?.name ?? "Patient"}</h1>
                {meta && <div className="rec-meta">{meta}</div>}
            </div>
            <div className="rec-head-actions">
                <button type="button" className="btn btn2" onClick={() => void openThread()} disabled={openingThread}>
                    {openingThread ? "Opening…" : "Message"}
                </button>
                {sessionAppt && <Link href={`/pro/session/${sessionAppt.id}`} className="btn">Start session</Link>}
            </div>
        </div>
    );

    // ── Overview ────────────────────────────────────────────────────────────
    const flagCard = flagged || yesFlags.length > 0 ? (
        <div className="rec-flag" role="note">
            <AlertTriangle size={20} strokeWidth={2} aria-hidden />
            <div>
                <div className="rec-flag-title">
                    {triage?.level === "IN_PERSON_REQUIRED" ? "In-person review advised" : "Flag from intake"}
                </div>
                {triage && triage.reasons.length > 0
                    ? triage.reasons.map((r, i) => <div key={i}>{r}</div>)
                    : yesFlags.map(a => <div key={a.questionId}>{sentence(a.questionId)}</div>)}
            </div>
        </div>
    ) : null;

    const detailsCard = (
        <section className="card rec-card">
            <h2>Patient details</h2>
            <dl className="rec-dl">
                <Row label="Age · Sex" value={[age !== null ? String(age) : "", pp?.sex ?? ""].filter(Boolean).join(" · ") || "—"} />
                <Row label="Location" value={pp?.location || "—"} />
                <Row label="Main complaint" value={intake?.complaint || "—"} />
                <Row label="Pain now" value={intake ? `${intake.painScore} / 10` : "—"} />
                {pp?.dob && <Row label="Date of birth" value={new Date(pp.dob).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: LAGOS })} />}
                <Row label="Emergency contact" value={pp?.emergencyContact || "—"} />
                <Row label="Email" value={p?.email ?? "—"} />
            </dl>
        </section>
    );

    const appointmentsCard = (
        <section className="card rec-card">
            <h2>Appointments</h2>
            {appointments.length === 0 ? (
                <p className="rec-empty">No sessions yet.</p>
            ) : (
                <ul className="rec-appts">
                    {appointments.map(a => {
                        const feedback = (chart?.exerciseFeedback ?? []).filter(f => f.appointment.id === a.id);
                        return (
                            <li key={a.id}>
                                <div className="rec-appt-row">
                                    <div style={{ minWidth: 0 }}>
                                        <div className="rec-appt-when">{whenLabel(a.startsAt)}</div>
                                        <div className="rec-meta">{[TYPE_LABEL[a.type] ?? sentence(a.type), MODE_LABEL[a.mode] ?? sentence(a.mode)].join(" · ")}</div>
                                    </div>
                                    <StatusChip tone={statusTone(a.status)}>{sentence(a.status)}</StatusChip>
                                </div>
                                {feedback.length > 0 && (
                                    <div className="rec-feedback">
                                        <div className="rec-kicker">Exercises tried in this session</div>
                                        {feedback.map(f => {
                                            const feel = f.feel ? FEEL[f.feel] : undefined;
                                            return (
                                                <div key={f.id} className="rec-feedback-item">
                                                    <div className="rec-feedback-head">
                                                        <span>{f.exercise.name}</span>
                                                        {f.feedbackAt ? (
                                                            <>
                                                                {feel && <StatusChip tone={feel.tone}>{feel.label}</StatusChip>}
                                                                {f.painScore !== null && <span>Pain {f.painScore}/10</span>}
                                                            </>
                                                        ) : <span className="rec-meta">No answer</span>}
                                                    </div>
                                                    {f.feedbackNote && <div className="rec-quote">“{f.feedbackNote}”</div>}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );

    // ── SOAP notes (and patient summaries) ─────────────────────────────────
    const notesPanel = (
        <div className="rec-stack">
            {notes === null ? (
                <p className="rec-empty">Loading…</p>
            ) : notes.length === 0 ? (
                <div className="card rec-empty">No session notes yet. Notes are written during or after each session.</div>
            ) : notes.map(n => (
                <section key={n.id} className="card rec-card">
                    <div className="rec-row-between">
                        <h2>{dateLabel(n.appointment.startsAt)}</h2>
                        {n.signedAt ? <StatusChip tone="ok">Signed</StatusChip> : <StatusChip tone="neutral">Draft</StatusChip>}
                    </div>
                    {([["Subjective", n.subjective], ["Objective", n.objective], ["Assessment", n.assessment], ["Plan", n.plan]] as const).map(([label, value]) => (
                        <div key={label}>
                            <div className="rec-kicker">{label}</div>
                            <div className="rec-body">{value}</div>
                        </div>
                    ))}
                    {n.addenda.length > 0 && (
                        <div className="rec-addenda">
                            <div className="rec-kicker">Addenda</div>
                            {n.addenda.map(ad => (
                                <div key={ad.id} className="rec-body">
                                    <span className="rec-meta" style={{ marginRight: 6 }}>{new Date(ad.addedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: LAGOS })}</span>
                                    {ad.body}
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            ))}

            <h2 className="rec-section-title">Patient summaries</h2>
            {docs === null ? (
                <p className="rec-empty">Loading…</p>
            ) : docs.length === 0 ? (
                <div className="card rec-empty">No patient summaries yet. Summaries are written after each completed session.</div>
            ) : docs.map(doc => (
                <section key={doc.id} className="card rec-card">
                    <div className="rec-row-between">
                        <h2>{dateLabel(doc.appointment.startsAt)}</h2>
                        {doc.approvedAt ? <StatusChip tone="ok">Approved</StatusChip> : <StatusChip tone="neutral">Draft</StatusChip>}
                    </div>
                    <p className="rec-body" style={{ margin: 0 }}>{doc.body}</p>
                </section>
            ))}
        </div>
    );

    // ── Intake ──────────────────────────────────────────────────────────────
    const intakePanel = !intake ? (
        <div className="card rec-empty">No intake on file.</div>
    ) : (
        <div className="rec-stack">
            {flagCard}
            <section className="card rec-card">
                <div className="rec-row-between">
                    <h2>Intake</h2>
                    {triage && <StatusChip tone={triage.level === "GREEN" ? "ok" : triage.level === "FLAG" ? "warn" : "danger"}>Triage · {sentence(triage.level)}</StatusChip>}
                </div>
                <div className="rec-meta">Completed {dateLabel(intake.createdAt)}</div>
                <dl className="rec-dl">
                    <Row label="Complaint" value={intake.complaint} />
                    <Row label="Body region" value={intake.bodyRegion} />
                    <Row label="Onset" value={intake.onset} />
                    <Row label="Pain score" value={`${intake.painScore} / 10`} />
                </dl>
                {intake.history && <div><div className="rec-kicker">Medical history</div><div className="rec-body">{intake.history}</div></div>}
                {intake.medications && <div><div className="rec-kicker">Medications</div><div className="rec-body">{intake.medications}</div></div>}
                {intake.redFlagAnswers?.length > 0 && (
                    <div>
                        <div className="rec-kicker">Red flag screening</div>
                        {yesFlags.length === 0
                            ? <div className="rec-body">No red flags reported</div>
                            : <div className="rec-chips">{yesFlags.map(a => <StatusChip key={a.questionId} tone="danger">{sentence(a.questionId)}</StatusChip>)}</div>}
                    </div>
                )}
            </section>
        </div>
    );

    // ── Referrals ───────────────────────────────────────────────────────────
    const referrals = chart?.referrals ?? [];
    const referralsPanel = (
        <div className="rec-stack">
            <div className="rec-row-between">
                <span className="rec-meta">{referrals.length} referral{referrals.length !== 1 ? "s" : ""}</span>
                <Link href="/pro/referrals" className="btn btn2">New referral</Link>
            </div>
            {referrals.length === 0 ? (
                <div className="card rec-empty">No referrals for this patient yet.</div>
            ) : referrals.map(ref => (
                <section key={ref.id} className="card rec-card">
                    <div className="rec-row-between">
                        <h2>{sentence(ref.toDiscipline)}{ref.receiver ? ` → ${ref.receiver.user.name}` : ""}</h2>
                        <StatusChip tone={ref.status === "ACCEPTED" ? "ok" : ref.status === "DECLINED" ? "danger" : "info"}>{sentence(ref.status)}</StatusChip>
                    </div>
                    <dl className="rec-dl">
                        <Row label="Urgency" value={sentence(ref.urgency)} />
                    </dl>
                    <div><div className="rec-kicker">Reason</div><div className="rec-body">{ref.reason}</div></div>
                    {ref.summary && <div><div className="rec-kicker">Summary</div><div className="rec-body">{ref.summary}</div></div>}
                    {ref.declineReason && <div><div className="rec-kicker">Decline reason</div><div className="rec-body">{ref.declineReason}</div></div>}
                </section>
            ))}
        </div>
    );

    // ── Program ─────────────────────────────────────────────────────────────
    const programActions = (
        <>
            <button type="button" className="btn btn2" disabled={draft.length === 0} onClick={() => setPatientView(draft)}>Preview as patient</button>
            <button type="button" className="btn" disabled={draft.length === 0 || saving || (!dirty && savedMsg)} onClick={() => void saveAndSend()}>
                {saving ? "Sending…" : "Save and send"}
            </button>
        </>
    );

    const programPanel = (
        <div className="rec-program">
            <div className="rec-program-main">
                <div className="rec-row-between">
                    <h2 className="rec-section-title" style={{ margin: 0 }}>Current program</h2>
                    {draft.length > 0 && (
                        dirty ? <StatusChip tone="warn">Unsaved changes</StatusChip>
                            : program ? <StatusChip tone="ok">Saved · {draft.length} exercise{draft.length === 1 ? "" : "s"}</StatusChip> : null
                    )}
                </div>
                <div className="r-card" style={{ paddingTop: 4, paddingBottom: 4 }}>
                    <PlanList items={draft} empty="No exercises in the program yet."
                        onEdit={i => setEditItem(i)}
                        onPreview={i => { const ex = exById.get(i.exerciseId); if (ex) openPreview(ex, i); }} />
                </div>
                <button type="button" className="r-btn-dashed rec-add" onClick={() => setLibraryOpen(true)}>
                    <Plus size={20} strokeWidth={2} aria-hidden /> Add exercise
                </button>
                <p className="rec-hint">Tap a row or Edit to change sets and reps. Changes are sent to the patient when you save.</p>
                {saveErr && <p role="alert" className="rec-alert">{saveErr}</p>}
                {savedMsg && !dirty && <p role="status" className="rec-ok">Program saved and sent. {firstName} has been notified.</p>}
                <div className="only-desktop-flex rec-program-actions">{programActions}</div>
            </div>
            <section className="card rec-card rec-library only-desktop" aria-label="Exercise library">
                <h2>Exercise library</h2>
                <p className="rec-meta" style={{ margin: 0 }}>Only clinically reviewed exercises can be added to a program.</p>
                <ExerciseLibrary exercises={reviewed} loaded={lib.loaded} error={lib.error} inPlanIds={inPlanIds}
                    emptyText="No clinically reviewed exercises yet." onPreview={ex => openPreview(ex)} />
            </section>
        </div>
    );

    return (
        <div className="rec-page">
            {header}

            <div className="rec-tabs">
                <ContentTabs tabs={TABS} active={tab} onChange={setTab} scroll label="Patient record" idPrefix="rec" />
            </div>

            <div role="tabpanel" id={`rec-panel-${tab}`} aria-labelledby={`rec-${tab}`} className="rec-panel">
                {tab === "overview" && (
                    <div className="rec-overview">
                        <div className="rec-stack">
                            {flagCard}
                            {detailsCard}
                        </div>
                        <div className="rec-stack">{appointmentsCard}</div>
                    </div>
                )}
                {tab === "notes" && notesPanel}
                {tab === "program" && programPanel}
                {tab === "intake" && intakePanel}
                {tab === "referrals" && referralsPanel}
            </div>

            {tab === "program" && <StickyActionBar className="rec-sticky">{programActions}</StickyActionBar>}

            <BottomSheet open={libraryOpen} onClose={() => setLibraryOpen(false)} title="Add exercise"
                description="Only clinically reviewed exercises can be added to a program.">
                <ExerciseLibrary exercises={reviewed} loaded={lib.loaded} error={lib.error} inPlanIds={inPlanIds}
                    emptyText="No clinically reviewed exercises yet." onPreview={ex => openPreview(ex)} />
            </BottomSheet>

            <ExercisePreviewSheet ex={preview?.ex ?? null} open={!!preview} onClose={() => setPreview(null)}
                dose={preview?.dose ?? DEFAULT_DOSE} onDoseChange={d => setPreview(pv => (pv ? { ...pv, dose: d } : pv))}
                actions={preview && (
                    <>
                        <button type="button" className="btn btn2" onClick={() => setPatientView([{ exerciseId: preview.ex.id, name: preview.ex.name, ...preview.dose }])}>Patient view</button>
                        <button type="button" className="btn" disabled={!preview.ex.clinicalReview}
                            onClick={() => { upsertDraft(preview.ex, preview.dose); setPreview(null); setLibraryOpen(false); }}>
                            {inPlanIds.has(preview.ex.id) ? "Update program" : "Add to program"}
                        </button>
                    </>
                )} />

            <ExerciseEditSheet item={editItem} open={!!editItem} onClose={() => setEditItem(null)}
                onPreview={editItem && exById.has(editItem.exerciseId) ? () => { const ex = exById.get(editItem.exerciseId); const it = editItem; setEditItem(null); if (ex) openPreview(ex, it); } : undefined}
                onRemove={editItem ? () => { setDraft(d => d.filter(x => x.exerciseId !== editItem.exerciseId)); setEditItem(null); setSavedMsg(false); } : undefined}
                onSave={dose => { if (editItem) upsertDraft({ id: editItem.exerciseId, name: editItem.name }, dose); setEditItem(null); }} />

            <PatientViewSheet open={!!patientView} onClose={() => setPatientView(null)} items={patientView ?? []} exercises={exById}
                confirming={saving} confirmLabel="Looks good, save and send"
                onConfirm={patientView === draft && draft.length > 0 ? () => void saveAndSend() : undefined} />
        </div>
    );
}

// ── Small helper component ─────────────────────────────────────────────────

function Row({ label, value }: { label: string; value: string }) {
    return (
        <div className="rec-dl-row">
            <dt>{label}</dt>
            <dd>{value}</dd>
        </div>
    );
}
