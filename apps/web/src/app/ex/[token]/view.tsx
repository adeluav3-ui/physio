"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, CircleAlert, Clock, Undo2 } from "lucide-react";
import { BottomSheet } from "@physio/ui";
import { TRIAL_RATINGS, TRIAL_RATING_LABELS, frequencyLabel, type TrialRating } from "@physio/shared";
import ExerciseMedia from "@/components/exercise-media";
import { MediaFallback, doseLine } from "@/components/exercise-plan";
import { ROLE_LABELS } from "@/lib/marketing";

type From = { name: string; discipline: string | null };
type Item = {
    id: string; sets: number; reps: number; holdSeconds: number; frequency: string; notes: string | null; doneToday: boolean;
    exercise: {
        name: string; region: string; howTo: string | null; instructions: string | null; cues: string; position: string | null;
        precautions: string | null; videoUrl: string | null; poseKey: string | null; poseData: unknown;
    };
};
type View =
    | { state: "ACTIVE"; from: From; note: string | null; expiresAt: string; durationDays: number; today: string; daysActive: number; items: Item[] }
    | { state: "ENDED" | "OFF"; from: From; expiresAt: string };

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" });
const api = (token: string, path = "") => `/api/proxy/exercise-links/public/${encodeURIComponent(token)}${path}`;

function fromLine(f: From): string {
    const role = f.discipline ? ROLE_LABELS[f.discipline] : null;
    return role ? `${f.name}, ${role.toLowerCase()}` : f.name;
}

export function ExerciseLinkView({ token }: { token: string }) {
    const [view, setView] = useState<View | null>(null);
    const [invalid, setInvalid] = useState(false);
    const [loadErr, setLoadErr] = useState(false);
    const [marking, setMarking] = useState<Item | null>(null);
    const [feel, setFeel] = useState<TrialRating | null>(null);
    const [pain, setPain] = useState<number | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    const [err, setErr] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            const r = await fetch(api(token), { cache: "no-store" });
            if (r.status === 404) { setInvalid(true); return; }
            if (!r.ok) throw new Error();
            setView(await r.json() as View);
            setLoadErr(false);
        } catch {
            setLoadErr(true);
        }
    }, [token]);
    useEffect(() => { void load(); }, [load]);

    function openMark(i: Item) {
        setFeel(null); setPain(null); setErr(null); setMarking(i);
    }

    async function send(method: "POST" | "DELETE", item: Item, body?: object) {
        setBusy(item.id); setErr(null);
        try {
            const r = await fetch(api(token, method === "POST" ? "/done" : `/done/${item.id}`), {
                method,
                ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
            });
            if (!r.ok) {
                const b = await r.json().catch(() => ({}));
                if (r.status === 410) { await load(); setMarking(null); return; }
                throw new Error((b as { message?: string }).message ?? "Could not save. Please try again.");
            }
            setView(v => (v && v.state === "ACTIVE"
                ? { ...v, items: v.items.map(x => (x.id === item.id ? { ...x, doneToday: method === "POST" } : x)) }
                : v));
            setMarking(null);
            if (method === "POST") void load();
        } catch (e) {
            setErr((e as Error).message);
        } finally {
            setBusy(null);
        }
    }

    const shell = (children: React.ReactNode) => (
        <div className="ex-page">
            <header className="ex-top">
                <img src="/brand/logo-horizontal-web.png" alt="Rehab360" className="ex-logo" />
            </header>
            <main className="ex-main">{children}</main>
            <footer className="ex-safety">
                <CircleAlert size={18} strokeWidth={2} aria-hidden />
                <p>Stop any exercise that causes sharp or worsening pain. This page is not for emergencies: if you have chest pain, trouble breathing or a fall with injury, call 112.</p>
            </footer>
        </div>
    );

    if (invalid) {
        return shell(
            <div className="card ex-state">
                <h1>This link is not valid</h1>
                <p className="mk-muted">Check that you have the whole link, or ask the person who sent it for a new one.</p>
            </div>,
        );
    }
    if (loadErr && !view) {
        return shell(
            <div className="card ex-state">
                <h1>Could not load your exercises</h1>
                <p className="mk-muted">Check your internet connection and try again.</p>
                <button type="button" className="btn" onClick={() => void load()}>Try again</button>
            </div>,
        );
    }
    if (!view) return shell(<p className="mk-muted" style={{ textAlign: "center", padding: 40 }}>Loading your exercises…</p>);

    if (view.state !== "ACTIVE") {
        return shell(
            <div className="card ex-state">
                <span className="mk-soon-icon" aria-hidden><Clock size={28} strokeWidth={2} /></span>
                <h1>{view.state === "ENDED" ? "This exercise plan has ended" : "This link has been switched off"}</h1>
                <p className="mk-muted">
                    {view.state === "ENDED" ? `It ran until ${fmt(view.expiresAt)}. ` : ""}
                    If you would like to keep going, ask {fromLine(view.from)} for a new link.
                </p>
            </div>,
        );
    }

    const done = view.items.filter(i => i.doneToday).length;
    const total = view.items.length;

    return shell(
        <>
            <section className="card ex-hero">
                <p className="ex-from">Exercises from</p>
                <h1>{fromLine(view.from)}</h1>
                {view.note && <blockquote className="ex-note">{view.note}</blockquote>}
                <p className="mk-muted ex-until">Do these until {fmt(view.expiresAt)}.</p>
                <div className="ex-today" aria-live="polite">
                    <div className="ex-today-row">
                        <b>{done === total ? "All done for today" : `${done} of ${total} done today`}</b>
                        <span className="mk-muted">{view.daysActive} day{view.daysActive === 1 ? "" : "s"} so far</span>
                    </div>
                    <div className="ex-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Done today">
                        <span style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
                    </div>
                </div>
            </section>

            <ol className="ex-list">
                {view.items.map((i, n) => {
                    const how = (i.exercise.howTo || i.exercise.instructions || i.exercise.cues || "").trim();
                    return (
                        <li key={i.id} className={`card ex-card${i.doneToday ? " ex-card-done" : ""}`}>
                            <div className="ex-card-head">
                                <span className="ex-num" aria-hidden>{i.doneToday ? <Check size={18} strokeWidth={2} /> : n + 1}</span>
                                <div style={{ minWidth: 0 }}>
                                    <h2>{i.exercise.name}</h2>
                                    <p className="ex-dose">{doseLine(i)}{i.frequency ? ` · ${frequencyLabel(i.frequency)}` : ""}</p>
                                </div>
                            </div>
                            <div className="ex-media">
                                <ExerciseMedia lazyVideo name={i.exercise.name} poseKey={i.exercise.poseKey} poseData={i.exercise.poseData}
                                    videoUrl={i.exercise.videoUrl} fallback={<MediaFallback />} />
                            </div>
                            {i.notes && <p className="ex-tip"><b>From {view.from.name.split(" ")[0]}:</b> {i.notes}</p>}
                            {i.exercise.position && <p className="ex-text"><b>Starting position:</b> {i.exercise.position}</p>}
                            {how && (
                                <div>
                                    <h3>How to do it</h3>
                                    <p className="ex-text" style={{ whiteSpace: "pre-line" }}>{how}</p>
                                </div>
                            )}
                            {i.exercise.precautions && <p className="ex-stop"><b>Stop if:</b> {i.exercise.precautions}</p>}
                            {i.doneToday ? (
                                <div className="ex-done-row">
                                    <span className="ex-done"><Check size={20} strokeWidth={2} aria-hidden /> Done today</span>
                                    <button type="button" className="mk-text-btn" disabled={busy === i.id} onClick={() => void send("DELETE", i)}>
                                        <Undo2 size={18} strokeWidth={2} aria-hidden /> Undo
                                    </button>
                                </div>
                            ) : (
                                <button type="button" className="btn ex-mark" onClick={() => openMark(i)}>Mark done</button>
                            )}
                            {err && busy === null && marking === null && <p role="alert" className="mk-err">{err}</p>}
                        </li>
                    );
                })}
            </ol>

            <BottomSheet open={!!marking} onClose={() => setMarking(null)} title={marking ? `${marking.exercise.name}: done` : ""}
                description="How did it feel? This helps your specialist adjust your exercises."
                footer={marking && (
                    <button type="button" className="btn r-grow" disabled={busy === marking.id}
                        onClick={() => void send("POST", marking, { itemId: marking.id, ...(feel ? { feel } : {}), ...(pain !== null ? { painScore: pain } : {}) })}>
                        {busy === marking.id ? "Saving…" : "Save"}
                    </button>
                )}>
                <fieldset className="ex-fieldset">
                    <legend>How did it feel? (optional)</legend>
                    <div className="ex-feel">
                        {TRIAL_RATINGS.map(r => (
                            <button key={r} type="button" aria-pressed={feel === r} className="ex-choice" onClick={() => setFeel(feel === r ? null : r)}>
                                <b>{TRIAL_RATING_LABELS[r].label}</b>
                                <span>{TRIAL_RATING_LABELS[r].sub}</span>
                            </button>
                        ))}
                    </div>
                </fieldset>
                <fieldset className="ex-fieldset">
                    <legend>Pain during the exercise, 0 (none) to 10 (worst) (optional)</legend>
                    <div className="ex-pain">
                        {Array.from({ length: 11 }, (_, n) => (
                            <button key={n} type="button" aria-pressed={pain === n} className="ex-pain-btn" onClick={() => setPain(pain === n ? null : n)}
                                aria-label={`Pain ${n} out of 10`}>{n}</button>
                        ))}
                    </div>
                </fieldset>
                {(feel === "painful" || (pain ?? 0) >= 7) && (
                    <p className="ex-stop" role="status">Rest and do not push through the pain. Let your specialist know before you do this one again.</p>
                )}
                {err && <p role="alert" className="mk-err">{err}</p>}
            </BottomSheet>
        </>,
    );
}
