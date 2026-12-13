"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { BottomSheet, StatusChip } from "@physio/ui";
import { TRIAL_RATING_LABELS, type TrialRating } from "@physio/shared";
import { doseLine } from "@/components/exercise-plan";
import { ExerciseLinkShare } from "@/components/exercise-link-share";
import { LINK_STATE, ago, apiJson, fmtDay, type LinkState } from "@/lib/exercise-links";

type Log = { day: string; feel: TrialRating | null; painScore: number | null; at: string };
type Detail = {
    id: string; token: string; label: string; note: string | null; durationDays: number;
    createdAt: string; expiresAt: string; revokedAt: string | null; state: LinkState;
    openedAt: string | null; lastActivityAt: string | null;
    items: {
        id: string; sets: number; reps: number; holdSeconds: number; frequency: string; notes: string | null;
        exercise: { id: string; name: string; region: string };
        logs: Log[];
    }[];
};

const FEEL_TONE: Record<TrialRating, "ok" | "info" | "danger"> = { easy: "ok", okay: "info", painful: "danger" };

export default function ExerciseLinkDetailPage() {
    const { id } = useParams<{ id: string }>();
    const [data, setData] = useState<Detail | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [confirmOff, setConfirmOff] = useState(false);
    const [turningOff, setTurningOff] = useState(false);

    const load = useCallback(() => {
        apiJson<Detail>(`exercise-links/${id}`).then(setData).catch((e: Error) => setError(e.message));
    }, [id]);
    useEffect(() => { load(); }, [load]);

    async function turnOff() {
        setTurningOff(true);
        try {
            await apiJson(`exercise-links/${id}/revoke`, { method: "POST" });
            setConfirmOff(false);
            load();
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setTurningOff(false);
        }
    }

    if (error && !data) {
        return (
            <div className="mk-page">
                <Link href="/pro/share" className="mk-text-btn">← Share exercises</Link>
                <div className="card mk-card"><p className="mk-muted" style={{ margin: 0 }}>{error}</p></div>
            </div>
        );
    }
    if (!data) return <div className="mk-page"><p className="mk-muted">Loading…</p></div>;

    const days = new Set(data.items.flatMap(i => i.logs.map(l => l.day)));
    const st = LINK_STATE[data.state];
    const painful = data.items.flatMap(i => i.logs.filter(l => l.feel === "painful" || (l.painScore ?? 0) >= 7).map(l => ({ ...l, name: i.exercise.name })));

    return (
        <div className="mk-page sx-page">
            <header className="mk-head">
                <div style={{ minWidth: 0 }}>
                    <Link href="/pro/share" className="mk-text-btn">← Share exercises</Link>
                    <div className="sx-row-top">
                        <h1 className="sx-name">{data.label}</h1>
                        <StatusChip tone={st.tone}>{st.label}</StatusChip>
                    </div>
                    <p className="mk-muted">
                        Sent {fmtDay(data.createdAt)} · {data.state === "OFF" ? `switched off ${fmtDay(data.revokedAt!)}` : data.state === "ENDED" ? `ended ${fmtDay(data.expiresAt)}` : `works until ${fmtDay(data.expiresAt, true)}`}
                    </p>
                </div>
            </header>

            <div className="mk-stats">
                <div className="card mk-stat"><span>Days done</span><b>{days.size}</b></div>
                <div className="card mk-stat"><span>Opened</span><b className="sx-stat-text">{data.openedAt ? ago(data.openedAt) : "Not yet"}</b></div>
                <div className="card mk-stat"><span>Last done</span><b className="sx-stat-text">{data.lastActivityAt ? ago(data.lastActivityAt) : "Not yet"}</b></div>
            </div>

            {painful.length > 0 && (
                <div className="rec-flag" role="status">
                    <span>Reported pain: {painful.slice(0, 3).map(p => `${p.name} on ${fmtDay(p.day)}${p.painScore !== null ? ` (${p.painScore}/10)` : ""}`).join("; ")}. You may want to check in.</span>
                </div>
            )}

            <div className="sx-grid">
                <section className="card mk-card" aria-labelledby="sx-ex">
                    <h2 id="sx-ex">Exercises</h2>
                    <ul className="mk-list">
                        {data.items.map(i => (
                            <li key={i.id} className="sx-item">
                                <div style={{ minWidth: 0, width: "100%" }}>
                                    <div className="mk-name">{i.exercise.name}</div>
                                    <div className="mk-muted">{doseLine(i, true)}</div>
                                    {i.logs.length === 0 ? (
                                        <div className="sx-progress">Not done yet</div>
                                    ) : (
                                        <ul className="sx-logs" aria-label={`Days ${i.exercise.name} was done`}>
                                            {i.logs.slice(0, 14).map(l => (
                                                <li key={l.day}>
                                                    <span>{fmtDay(l.day, true)}</span>
                                                    {l.feel && <StatusChip tone={FEEL_TONE[l.feel]}>{TRIAL_RATING_LABELS[l.feel].label}</StatusChip>}
                                                    {l.painScore !== null && <span className="mk-muted">Pain {l.painScore}/10</span>}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>

                <div className="mk-col">
                    {data.state === "ACTIVE" && (
                        <section className="card mk-card" aria-labelledby="sx-share-h">
                            <h2 id="sx-share-h">Link and QR code</h2>
                            <ExerciseLinkShare token={data.token} />
                        </section>
                    )}
                    {data.note && (
                        <section className="card mk-card">
                            <h2>Your message</h2>
                            <p className="mk-muted" style={{ margin: 0, whiteSpace: "pre-line" }}>{data.note}</p>
                        </section>
                    )}
                    {data.state === "ACTIVE" && (
                        <button type="button" className="btn btn3" onClick={() => setConfirmOff(true)}>Switch off link</button>
                    )}
                    {data.state !== "ACTIVE" && (
                        <Link href="/pro/share/new" className="btn">Send a new link</Link>
                    )}
                </div>
            </div>

            <BottomSheet open={confirmOff} onClose={() => setConfirmOff(false)} title="Switch off this link?"
                description="The person will no longer see these exercises. Their progress stays here."
                footer={<>
                    <button type="button" className="btn btn2" onClick={() => setConfirmOff(false)} disabled={turningOff}>Keep it on</button>
                    <button type="button" className="btn btn3 r-grow" onClick={() => void turnOff()} disabled={turningOff}>{turningOff ? "Switching off…" : "Switch off"}</button>
                </>}>
                {error && <p role="alert" className="mk-err">{error}</p>}
            </BottomSheet>
        </div>
    );
}
