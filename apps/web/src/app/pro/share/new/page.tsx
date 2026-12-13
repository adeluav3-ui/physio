"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Pill, PillRow, StickyActionBar } from "@physio/ui";
import { EXERCISE_LINK_DURATIONS, EXERCISE_LINK_MAX_ITEMS, exerciseLinkDurationLabel } from "@physio/shared";
import {
    DEFAULT_DOSE, ExerciseEditSheet, ExerciseLibrary, ExercisePreviewSheet, PlanList, useExerciseLibrary,
    type Dose, type LibExercise, type PlanDraftItem,
} from "@/components/exercise-plan";
import { ExerciseLinkShare } from "@/components/exercise-link-share";
import { apiJson, fmtDay } from "@/lib/exercise-links";

type Created = { id: string; token: string; expiresAt: string };

export default function NewExerciseLinkPage() {
    const router = useRouter();
    const lib = useExerciseLibrary(true);
    const [label, setLabel] = useState("");
    const [days, setDays] = useState<number>(14);
    const [note, setNote] = useState("");
    const [items, setItems] = useState<PlanDraftItem[]>([]);
    const [preview, setPreview] = useState<LibExercise | null>(null);
    const [previewDose, setPreviewDose] = useState<Dose>(DEFAULT_DOSE);
    const [editing, setEditing] = useState<PlanDraftItem | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [created, setCreated] = useState<Created | null>(null);

    const byId = useMemo(() => new Map(lib.exercises.map(e => [e.id, e])), [lib.exercises]);
    const inPlan = useMemo(() => new Set(items.map(i => i.exerciseId)), [items]);
    const full = items.length >= EXERCISE_LINK_MAX_ITEMS;
    const missing = !label.trim() ? "Add who this is for" : items.length === 0 ? "Add at least one exercise" : null;

    function openPreview(ex: LibExercise) {
        const existing = items.find(i => i.exerciseId === ex.id);
        setPreviewDose(existing ? { sets: existing.sets, reps: existing.reps, holdSeconds: existing.holdSeconds, frequency: existing.frequency, notes: existing.notes } : DEFAULT_DOSE);
        setPreview(ex);
    }

    function addOrUpdate(ex: LibExercise, dose: Dose) {
        setItems(list => list.some(i => i.exerciseId === ex.id)
            ? list.map(i => (i.exerciseId === ex.id ? { ...i, ...dose } : i))
            : [...list, { exerciseId: ex.id, name: ex.name, ...dose }]);
        setPreview(null);
    }

    async function create() {
        if (missing) { setError(missing); return; }
        setSaving(true); setError(null);
        try {
            const out = await apiJson<Created>("exercise-links", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    label: label.trim(),
                    note: note.trim() || undefined,
                    durationDays: days,
                    items: items.map(i => ({
                        exerciseId: i.exerciseId, sets: i.sets, reps: i.reps, holdSeconds: i.holdSeconds,
                        frequency: i.frequency, notes: i.notes.trim() || undefined,
                    })),
                }),
            });
            setCreated(out);
            window.scrollTo({ top: 0 });
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setSaving(false);
        }
    }

    if (created) {
        return (
            <div className="mk-page sx-page sx-done">
                <div className="card mk-card">
                    <div className="sx-done-head">
                        <CheckCircle2 size={28} strokeWidth={2} aria-hidden className="sx-done-icon" />
                        <div>
                            <h1>Link ready for {label.trim()}</h1>
                            <p className="mk-muted">{items.length} exercise{items.length === 1 ? "" : "s"} · works until {fmtDay(created.expiresAt, true)}</p>
                        </div>
                    </div>
                    <ExerciseLinkShare token={created.token} big />
                    <p className="mk-help">Anyone with this link can see these exercises, so send it only to the person it is for. The person does not need an account.</p>
                </div>
                <div className="mk-row">
                    <Link href="/pro/share" className="btn btn2">All links</Link>
                    <button type="button" className="btn" onClick={() => router.push(`/pro/share/${created.id}`)}>See progress</button>
                </div>
            </div>
        );
    }

    return (
        <div className="mk-page sx-page">
            <header className="mk-head">
                <div>
                    <Link href="/pro/share" className="mk-text-btn">← Share exercises</Link>
                    <h1>New exercise link</h1>
                    <p className="mk-muted">Pick the exercises, set the dose and how long, then send the link.</p>
                </div>
            </header>

            <div className="sx-grid">
                <div className="mk-col">
                    <section className="card mk-card" aria-labelledby="sx-who">
                        <h2 id="sx-who">Who is it for?</h2>
                        <label htmlFor="sx-label" className="mk-label">Name or note (only you see this)</label>
                        <input id="sx-label" className="in" value={label} maxLength={60} onChange={e => setLabel(e.target.value)}
                            placeholder="e.g. Mrs Ade's mother" autoComplete="off" />
                    </section>

                    <section className="card mk-card" aria-labelledby="sx-how-long">
                        <h2 id="sx-how-long">How long should they do them?</h2>
                        <PillRow label="How long">
                            {EXERCISE_LINK_DURATIONS.map(d => (
                                <Pill key={d} pressed={days === d} onClick={() => setDays(d)}>{exerciseLinkDurationLabel(d)}</Pill>
                            ))}
                        </PillRow>
                        <p className="mk-help">The link stops working after this. The longest is one month.</p>
                    </section>

                    <section className="card mk-card" aria-labelledby="sx-plan">
                        <h2 id="sx-plan">Exercises ({items.length})</h2>
                        <PlanList items={items} empty="No exercises yet. Pick some from the library."
                            onEdit={i => setEditing(i)}
                            onPreview={i => { const ex = byId.get(i.exerciseId); if (ex) openPreview(ex); }} />
                        {full && <p className="mk-help">You can add up to {EXERCISE_LINK_MAX_ITEMS} exercises to one link.</p>}
                    </section>

                    <section className="card mk-card" aria-labelledby="sx-note-h">
                        <h2 id="sx-note-h">Message (optional)</h2>
                        <label htmlFor="sx-note" className="mk-label">Shown at the top of their page</label>
                        <textarea id="sx-note" className="in" rows={3} maxLength={500} value={note} onChange={e => setNote(e.target.value)}
                            placeholder="e.g. Do these slowly. Stop if anything hurts and message me." />
                    </section>
                </div>

                <section className="card mk-card sx-library" aria-labelledby="sx-lib">
                    <h2 id="sx-lib">Exercise library</h2>
                    <ExerciseLibrary exercises={lib.exercises} loaded={lib.loaded} error={lib.error} onPreview={openPreview} inPlanIds={inPlan} />
                </section>
            </div>

            <StickyActionBar desktopInline>
                {error && <p role="alert" className="mk-err sx-bar-err">{error}</p>}
                <button type="button" className="btn r-grow" onClick={() => void create()} disabled={saving}>
                    {saving ? "Creating…" : `Create link and QR code${items.length ? ` (${items.length})` : ""}`}
                </button>
            </StickyActionBar>

            <ExercisePreviewSheet ex={preview} open={!!preview} onClose={() => setPreview(null)} hideReviewNote
                dose={previewDose} onDoseChange={setPreviewDose}
                actions={preview && (inPlan.has(preview.id) ? (
                    <button type="button" className="btn r-grow" onClick={() => addOrUpdate(preview, previewDose)}>Update</button>
                ) : (
                    <button type="button" className="btn r-grow" disabled={full} onClick={() => addOrUpdate(preview, previewDose)}>
                        {full ? `Up to ${EXERCISE_LINK_MAX_ITEMS} exercises` : "Add to link"}
                    </button>
                ))} />

            <ExerciseEditSheet item={editing} open={!!editing} onClose={() => setEditing(null)} saveLabel="Save"
                onSave={dose => { setItems(list => list.map(i => (i.exerciseId === editing?.exerciseId ? { ...i, ...dose } : i))); setEditing(null); }}
                onRemove={() => { setItems(list => list.filter(i => i.exerciseId !== editing?.exerciseId)); setEditing(null); }}
                onPreview={() => { const ex = editing && byId.get(editing.exerciseId); setEditing(null); if (ex) openPreview(ex); }} />
        </div>
    );
}
