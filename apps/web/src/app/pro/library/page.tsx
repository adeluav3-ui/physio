"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";

const ExerciseViewer = dynamic(() => import("@/components/exercise-viewer"), { ssr: false });
import ExerciseMedia, { HasVideoBadge } from "@/components/exercise-media";
import { youTubeId, youTubeThumbUrl } from "@physio/shared";

// Read-only view of the exercise library for professionals. Nothing here edits the
// library: corrections, observations and suggestions go to the admin as feedback.

type Exercise = {
    id: string;
    csvId: string | null;
    name: string;
    region: string;
    joint: string | null;
    purpose: string | null;
    goal: string | null;
    conditions: string | null;
    position: string | null;
    howTo: string | null;
    dose: string | null;
    progression: string | null;
    precautions: string | null;
    equipment: string | null;
    poseKey: string | null;
    poseData: unknown;
    videoUrl: string | null;
    instructions: string | null;
    cues: string;
    contraindications: string | null;
    clinicalReview: boolean;
};

type Feedback = {
    id: string;
    kind: Kind;
    message: string;
    status: "OPEN" | "RESOLVED";
    adminNote: string | null;
    createdAt: string;
    resolvedAt: string | null;
    exercise: { id: string; csvId: string | null; name: string } | null;
};

type Kind = "CORRECTION" | "OBSERVATION" | "ADDITION" | "OTHER";

const KINDS: { value: Kind; label: string; hint: string }[] = [
    { value: "CORRECTION", label: "Correction", hint: "Something is wrong: text, dose, precautions or the animation" },
    { value: "OBSERVATION", label: "Observation", hint: "A clinical note or concern worth knowing" },
    { value: "ADDITION", label: "Addition", hint: "Something to add: a cue, progression or a new exercise" },
    { value: "OTHER", label: "Other", hint: "Anything else" },
];
const KIND_LABEL: Record<Kind, string> = { CORRECTION: "Correction", OBSERVATION: "Observation", ADDITION: "Addition", OTHER: "Other" };

const REGION_TABS = [
    { label: "All", regions: null as null | string[] },
    { label: "Upper limbs", regions: ["Upper limbs"] },
    { label: "Lower limbs", regions: ["Lower limbs"] },
    { label: "Back and neck", regions: ["Back/Trunk", "Neck"] },
    { label: "Face", regions: ["Face"] },
];

const F = "'Figtree',sans-serif";
const NAVY = "#022449";
const MUTED = "#4f6478";

function groupBy<T>(arr: T[], key: (item: T) => string) {
    const map = new Map<string, T[]>();
    for (const item of arr) {
        const k = key(item);
        const bucket = map.get(k);
        if (bucket) bucket.push(item); else map.set(k, [item]);
    }
    return Array.from(map.entries()).map(([label, items]) => ({ label, items }));
}

const fmtDate = (s: string) => new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function ProLibraryPage() {
    const [exercises, setExercises] = useState<Exercise[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [search, setSearch] = useState("");
    const [regionTab, setRegionTab] = useState("All");
    const [view, setView] = useState<"library" | "feedback">("library");
    const [open, setOpen] = useState<Exercise | null>(null);
    // `undefined` = form closed; `null` = general feedback not tied to one exercise
    const [feedbackFor, setFeedbackFor] = useState<Exercise | null | undefined>(undefined);
    const [mine, setMine] = useState<Feedback[]>([]);
    const [toast, setToast] = useState("");

    useEffect(() => {
        fetch("/api/proxy/programs/exercises")
            .then(r => (r.ok ? r.json() : Promise.reject()))
            .then(d => setExercises(Array.isArray(d) ? d : []))
            .catch(() => setLoadError(true))
            .finally(() => setLoading(false));
        loadMine();
    }, []);

    function loadMine() {
        fetch("/api/proxy/library-feedback/mine")
            .then(r => (r.ok ? r.json() : []))
            .then(d => setMine(Array.isArray(d) ? d : []))
            .catch(() => { /* empty */ });
    }

    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(() => setToast(""), 4000);
        return () => clearTimeout(t);
    }, [toast]);

    const groups = useMemo(() => {
        const tab = REGION_TABS.find(t => t.label === regionTab)!;
        const q = search.trim().toLowerCase();
        const visible = exercises.filter(ex => {
            if (tab.regions && !tab.regions.includes(ex.region)) return false;
            if (!q) return true;
            return [ex.name, ex.region, ex.joint, ex.goal, ex.csvId, ex.purpose, ex.conditions]
                .some(v => v?.toLowerCase().includes(q));
        });
        const sorted = [...visible].sort((a, b) => {
            const pa = a.purpose === "Diagnosis" ? 1 : 0, pb = b.purpose === "Diagnosis" ? 1 : 0;
            return pa !== pb ? pa - pb : a.name.localeCompare(b.name);
        });
        return groupBy(sorted, ex => ex.joint ?? "Other");
    }, [exercises, regionTab, search]);

    const openCount = mine.filter(f => f.status === "OPEN").length;

    return (
        <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
                <div>
                    <h1 style={{ font: `700 28px ${F}`, margin: 0, color: NAVY }}>Exercise library</h1>
                    <p style={{ font: `400 14px ${F}`, color: MUTED, margin: "4px 0 0" }}>
                        {loading ? "Loading…" : `${exercises.length} exercises · view only`}
                    </p>
                </div>
                <button type="button" className="btn btn2" onClick={() => setFeedbackFor(null)}>
                    Suggest a change or new exercise
                </button>
            </div>

            <div style={{ marginTop: 16, padding: "12px 14px", borderRadius: 10, background: "#eef6ff", border: "1px solid #bfdbfe", font: `400 13px/1.5 ${F}`, color: NAVY }}>
                The library is managed by the Rehab360 team, so it can&apos;t be edited here. If you spot something to
                correct, have an observation, or want something added, open the exercise and tap <strong>Send feedback to admin</strong>.
            </div>

            <div role="tablist" style={{ display: "flex", gap: 4, marginTop: 18, borderBottom: "1px solid #d9e3ec" }}>
                {([["library", "Library"], ["feedback", `My feedback${mine.length ? ` (${mine.length})` : ""}`]] as const).map(([k, label]) => (
                    <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => setView(k)} style={{
                        padding: "10px 14px", border: "none", background: "none", cursor: "pointer",
                        font: `600 14px ${F}`, color: view === k ? NAVY : "#7a93a8",
                        borderBottom: `2px solid ${view === k ? NAVY : "transparent"}`, marginBottom: -1,
                    }}>
                        {label}
                        {k === "feedback" && openCount > 0 && (
                            <span style={{ marginLeft: 6, padding: "1px 7px", borderRadius: 10, background: "#fdf1d8", color: "#92400e", font: `600 11px ${F}` }}>
                                {openCount} open
                            </span>
                        )}
                    </button>
                ))}
            </div>

            {view === "feedback" ? (
                <MyFeedback items={mine} />
            ) : (
                <>
                    <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap", alignItems: "center" }}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", flex: "1 1 340px" }}>
                            {REGION_TABS.map(t => (
                                <button key={t.label} type="button" onClick={() => setRegionTab(t.label)} style={{
                                    padding: "6px 14px", borderRadius: 20, border: "1.5px solid",
                                    borderColor: regionTab === t.label ? NAVY : "#d9e3ec",
                                    background: regionTab === t.label ? NAVY : "#fff",
                                    color: regionTab === t.label ? "#fff" : MUTED,
                                    font: `500 13px ${F}`, cursor: "pointer", whiteSpace: "nowrap",
                                }}>{t.label}</button>
                            ))}
                        </div>
                        <input type="search" placeholder="Search exercises…" value={search} aria-label="Search exercises"
                            onChange={e => setSearch(e.target.value)} className="in" style={{ flex: "1 1 200px", maxWidth: 320 }} />
                    </div>

                    <div style={{ marginTop: 24 }}>
                        {loading ? (
                            <div className="card" style={{ padding: 40, textAlign: "center", color: MUTED, font: `400 14px ${F}` }}>Loading exercises…</div>
                        ) : loadError ? (
                            <div className="card" style={{ padding: 40, textAlign: "center", color: "#991b1b", font: `400 14px ${F}` }}>Could not load the library. Please refresh.</div>
                        ) : groups.length === 0 ? (
                            <div className="card" style={{ padding: 40, textAlign: "center", color: MUTED, font: `400 14px ${F}` }}>No exercises match your search.</div>
                        ) : groups.map(({ label, items }) => (
                            <section key={label} style={{ marginBottom: 32 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                                    <h2 style={{ font: `700 17px ${F}`, color: NAVY, margin: 0 }}>{label}</h2>
                                    <span style={{ font: `400 13px ${F}`, color: "#7a93a8" }}>{items.length} exercise{items.length !== 1 ? "s" : ""}</span>
                                    <div style={{ flex: 1, height: 1, background: "#e8f0f7" }} />
                                </div>
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 }}>
                                    {items.map(ex => <ExerciseCard key={ex.id} ex={ex} onOpen={() => setOpen(ex)} />)}
                                </div>
                            </section>
                        ))}
                    </div>
                </>
            )}

            {open && (
                <ExerciseDetail ex={open} onClose={() => setOpen(null)} onFeedback={() => setFeedbackFor(open)} />
            )}

            {feedbackFor !== undefined && (
                <FeedbackForm
                    exercise={feedbackFor}
                    onClose={() => setFeedbackFor(undefined)}
                    onSent={() => {
                        setFeedbackFor(undefined);
                        setOpen(null);
                        setToast("Thanks. Your feedback has been sent to the admin.");
                        loadMine();
                    }}
                />
            )}

            {toast && (
                <div role="status" style={{
                    position: "fixed", left: "50%", bottom: 90, transform: "translateX(-50%)", zIndex: 60,
                    background: NAVY, color: "#fff", padding: "10px 16px", borderRadius: 10, font: `500 14px ${F}`,
                    boxShadow: "0 6px 20px rgba(2,36,73,.25)", maxWidth: "calc(100vw - 32px)",
                }}>{toast}</div>
            )}
        </>
    );
}

function StatusBadge({ reviewed }: { reviewed: boolean }) {
    return reviewed ? (
        <span style={{ padding: "2px 8px", borderRadius: 6, font: `600 11px ${F}`, background: "#f0fdf4", color: "#166534", border: "1px solid #bbf7d0" }}>Reviewed</span>
    ) : (
        <span style={{ padding: "2px 8px", borderRadius: 6, font: `600 11px ${F}`, background: "#fdf1d8", color: "#92400e", border: "1px solid #fcd34d" }}>Draft: needs review</span>
    );
}

function NoMedia() {
    return (
        <div style={{ width: "100%", aspectRatio: "4/3", background: "#dfe8f0", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ font: `400 13px ${F}`, color: "#7a93a8" }}>No animation or video yet</span>
        </div>
    );
}

/** Card thumbnail: the animation, or the video's preview image when there is no animation. */
function Media({ ex }: { ex: Exercise }) {
    const vid = youTubeId(ex.videoUrl);
    if (ex.poseKey) {
        return <ExerciseViewer csvId={ex.poseKey} {...(ex.poseData ? { poseOverride: ex.poseData } : {})} />;
    }
    if (vid) {
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={youTubeThumbUrl(vid)} alt="" style={{ width: "100%", aspectRatio: "4/3", objectFit: "cover", display: "block" }} />;
    }
    return <NoMedia />;
}

function ExerciseCard({ ex, onOpen }: { ex: Exercise; onOpen: () => void }) {
    return (
        <div className="card" style={{ padding: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
            <div style={{ position: "relative" }}>
                <Media ex={ex} />
                <span style={{ position: "absolute", top: 8, right: 8, zIndex: 10, pointerEvents: "none" }}>
                    <StatusBadge reviewed={ex.clinicalReview} />
                </span>
                <span style={{ position: "absolute", bottom: 8, left: 8, zIndex: 10, pointerEvents: "none" }}>
                    <HasVideoBadge videoUrl={ex.videoUrl} />
                </span>
            </div>
            <button type="button" onClick={onOpen} style={{
                all: "unset", cursor: "pointer", padding: "12px 14px", display: "flex", flexDirection: "column", gap: 4, flex: 1,
            }}>
                <span style={{ display: "flex", alignItems: "baseline", gap: 6, flexWrap: "wrap" }}>
                    <span style={{ font: `700 14px ${F}`, color: NAVY }}>{ex.name}</span>
                    {ex.csvId && <span style={{ font: "600 10px 'Fira Code',monospace", color: "#7a93a8", background: "#f0f4f8", padding: "1px 5px", borderRadius: 4 }}>{ex.csvId}</span>}
                </span>
                {ex.goal && (
                    <span style={{ font: `400 12px/1.4 ${F}`, color: MUTED, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{ex.goal}</span>
                )}
                {ex.dose && <span style={{ font: `500 12px ${F}`, color: NAVY }}>{ex.dose}</span>}
                <span style={{ font: `600 12px ${F}`, color: "#1b7d0e", marginTop: 4 }}>View details →</span>
            </button>
        </div>
    );
}

function Overlay({ children, onClose, label }: { children: React.ReactNode; onClose: () => void; label: string }) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        document.addEventListener("keydown", onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
    }, [onClose]);
    return (
        <div role="dialog" aria-modal="true" aria-label={label} onClick={onClose} style={{
            position: "fixed", inset: 0, zIndex: 50, background: "rgba(2,36,73,.45)",
            display: "flex", alignItems: "center", justifyContent: "center", padding: 12,
        }}>
            <div onClick={e => e.stopPropagation()} style={{
                background: "#fff", width: "100%", maxWidth: 720, maxHeight: "calc(100dvh - 24px)", overflowY: "auto",
                borderRadius: 16, boxShadow: "0 8px 30px rgba(2,36,73,.25)",
            }}>
                {children}
            </div>
        </div>
    );
}

function Section({ title, text }: { title: string; text: string | null | undefined }) {
    if (!text || !text.trim()) return null;
    return (
        <div style={{ marginTop: 14 }}>
            <h3 style={{ font: `700 13px ${F}`, color: NAVY, margin: "0 0 4px", textTransform: "uppercase", letterSpacing: ".03em" }}>{title}</h3>
            <p style={{ font: `400 14px/1.55 ${F}`, color: "#1f3b57", margin: 0, whiteSpace: "pre-line" }}>{text}</p>
        </div>
    );
}

function ExerciseDetail({ ex, onClose, onFeedback }: { ex: Exercise; onClose: () => void; onFeedback: () => void }) {
    return (
        <Overlay onClose={onClose} label={ex.name}>
            <div style={{ position: "sticky", top: 0, zIndex: 20, background: "#fff", padding: "14px 18px", borderBottom: "1px solid #e8f0f7", display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ font: `700 18px ${F}`, color: NAVY }}>{ex.name}</div>
                    <div style={{ font: `400 12px ${F}`, color: "#7a93a8", marginTop: 2 }}>
                        {[ex.csvId, ex.joint ?? ex.region, ex.purpose].filter(Boolean).join(" · ")}
                    </div>
                </div>
                <button type="button" onClick={onClose} aria-label="Close" style={{ border: "none", background: "#f0f4f8", borderRadius: 8, width: 34, height: 34, cursor: "pointer", font: `600 18px ${F}`, color: NAVY }}>×</button>
            </div>
            <div style={{ position: "relative" }}>
                <div style={{ padding: "0 18px" }}>
                    <ExerciseMedia name={ex.name} poseKey={ex.poseKey} poseData={ex.poseData} videoUrl={ex.videoUrl}
                        fallback={<NoMedia />} />
                </div>
            </div>
            <div style={{ padding: "6px 18px 18px" }}>
                <div style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <StatusBadge reviewed={ex.clinicalReview} />
                    <span style={{ font: `400 12px ${F}`, color: "#7a93a8" }}>View only</span>
                </div>
                <Section title="Goal" text={ex.goal} />
                <Section title="Dose" text={ex.dose} />
                <Section title="Starting position" text={ex.position} />
                <Section title="How to do it" text={ex.howTo} />
                <Section title="Instructions" text={ex.instructions} />
                <Section title="Stop if / precautions" text={ex.precautions} />
                <Section title="Contraindications" text={ex.contraindications} />
                <Section title="Equipment" text={ex.equipment} />
                <Section title="Conditions / indications" text={ex.conditions} />
                <Section title="Progression" text={ex.progression} />
                <Section title="Clinical cues" text={ex.cues} />
            </div>
            <div style={{ position: "sticky", bottom: 0, background: "#fff", borderTop: "1px solid #e8f0f7", padding: "12px 18px", display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ font: `400 13px ${F}`, color: MUTED, flex: "1 1 200px" }}>Something to correct, note or add?</span>
                <button type="button" className="btn" onClick={onFeedback}>Send feedback to admin</button>
            </div>
        </Overlay>
    );
}

function FeedbackForm({ exercise, onClose, onSent }: { exercise: Exercise | null; onClose: () => void; onSent: () => void }) {
    const [kind, setKind] = useState<Kind>(exercise ? "CORRECTION" : "ADDITION");
    const [message, setMessage] = useState("");
    const [sending, setSending] = useState(false);
    const [err, setErr] = useState("");

    async function send() {
        if (message.trim().length < 5) { setErr("Please describe it in a few words."); return; }
        setSending(true); setErr("");
        try {
            const r = await fetch("/api/proxy/library-feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...(exercise && { exerciseId: exercise.id }), kind, message: message.trim() }),
            });
            if (!r.ok) {
                const b = await r.json().catch(() => ({}));
                throw new Error((b as { message?: string }).message ?? "Could not send. Please try again.");
            }
            onSent();
        } catch (e) {
            setErr((e as Error).message);
            setSending(false);
        }
    }

    return (
        <Overlay onClose={onClose} label="Send feedback to admin">
            <div style={{ padding: 18 }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                    <div style={{ flex: 1 }}>
                        <h2 style={{ font: `700 18px ${F}`, color: NAVY, margin: 0 }}>Send feedback to admin</h2>
                        <p style={{ font: `400 13px ${F}`, color: MUTED, margin: "4px 0 0" }}>
                            {exercise ? <>About <strong>{exercise.name}</strong>{exercise.csvId ? ` (${exercise.csvId})` : ""}</> : "General library feedback or a new exercise"}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Close" style={{ border: "none", background: "#f0f4f8", borderRadius: 8, width: 34, height: 34, cursor: "pointer", font: `600 18px ${F}`, color: NAVY }}>×</button>
                </div>

                <fieldset style={{ border: "none", padding: 0, margin: "16px 0 0" }}>
                    <legend style={{ font: `600 13px ${F}`, color: NAVY, marginBottom: 8 }}>Type</legend>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
                        {KINDS.map(k => (
                            <label key={k.value} style={{
                                display: "block", padding: "10px 12px", borderRadius: 10, cursor: "pointer",
                                border: `1.5px solid ${kind === k.value ? NAVY : "#d9e3ec"}`, background: kind === k.value ? "#f3f7fb" : "#fff",
                            }}>
                                <input type="radio" name="kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} style={{ marginRight: 6, accentColor: NAVY }} />
                                <span style={{ font: `600 14px ${F}`, color: NAVY }}>{k.label}</span>
                                <span style={{ display: "block", font: `400 12px/1.4 ${F}`, color: MUTED, marginTop: 2 }}>{k.hint}</span>
                            </label>
                        ))}
                    </div>
                </fieldset>

                <label htmlFor="fb-message" style={{ display: "block", font: `600 13px ${F}`, color: NAVY, margin: "16px 0 6px" }}>Details</label>
                <textarea id="fb-message" className="in" rows={5} value={message} maxLength={4000}
                    onChange={e => setMessage(e.target.value)}
                    placeholder={exercise ? "What should change, and why? e.g. the dose, a precaution, or something in the animation." : "Describe the exercise or change you would like to see."} />

                {err && <div role="alert" style={{ marginTop: 10, padding: "10px 14px", background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: 8, font: `400 13px ${F}`, color: "#991b1b" }}>{err}</div>}

                <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
                    <button type="button" className="btn" onClick={send} disabled={sending}>{sending ? "Sending…" : "Send to admin"}</button>
                    <button type="button" className="btn btn2" onClick={onClose} disabled={sending}>Cancel</button>
                </div>
            </div>
        </Overlay>
    );
}

function MyFeedback({ items }: { items: Feedback[] }) {
    if (items.length === 0) {
        return (
            <div className="card" style={{ marginTop: 20, padding: 32, textAlign: "center", color: MUTED, font: `400 14px ${F}` }}>
                You haven&apos;t sent any feedback yet. Open an exercise and tap <strong>Send feedback to admin</strong>.
            </div>
        );
    }
    return (
        <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 12 }}>
            {items.map(f => (
                <div key={f.id} className="card" style={{ padding: 16 }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <span style={{ font: `700 14px ${F}`, color: NAVY }}>
                            {f.exercise ? `${f.exercise.name}${f.exercise.csvId ? ` (${f.exercise.csvId})` : ""}` : "General feedback"}
                        </span>
                        <span style={{ padding: "1px 8px", borderRadius: 6, font: `600 11px ${F}`, background: "#e8f4fd", color: "#1565c0" }}>{KIND_LABEL[f.kind]}</span>
                        <span style={{
                            padding: "1px 8px", borderRadius: 6, font: `600 11px ${F}`,
                            background: f.status === "RESOLVED" ? "#f0fdf4" : "#fdf1d8", color: f.status === "RESOLVED" ? "#166534" : "#92400e",
                        }}>{f.status === "RESOLVED" ? "Reviewed" : "Waiting for admin"}</span>
                        <span style={{ marginLeft: "auto", font: `400 12px ${F}`, color: "#7a93a8" }}>{fmtDate(f.createdAt)}</span>
                    </div>
                    <p style={{ font: `400 14px/1.5 ${F}`, color: "#1f3b57", margin: "8px 0 0", whiteSpace: "pre-line" }}>{f.message}</p>
                    {f.adminNote && (
                        <div style={{ marginTop: 10, padding: "10px 12px", borderRadius: 8, background: "#f3f7fb", borderLeft: `3px solid ${NAVY}` }}>
                            <div style={{ font: `600 12px ${F}`, color: NAVY }}>Reply from admin</div>
                            <p style={{ font: `400 14px/1.5 ${F}`, color: "#1f3b57", margin: "4px 0 0", whiteSpace: "pre-line" }}>{f.adminNote}</p>
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
