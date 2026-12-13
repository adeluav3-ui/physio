"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Plus, Send } from "lucide-react";
import { StatusChip } from "@physio/ui";
import { EXERCISE_LINK_INACTIVE_DAYS } from "@physio/shared";
import { LINK_STATE, ago, apiJson, fmtDay, type LinkState } from "@/lib/exercise-links";

type Row = {
    id: string; label: string; durationDays: number; createdAt: string; expiresAt: string; state: LinkState;
    openedAt: string | null; lastActivityAt: string | null; exerciseCount: number; daysActive: number; doneToday: number;
};

/** One line on how the person is doing, in plain words. */
function progressLine(r: Row): string {
    if (r.state !== "ACTIVE") return `${r.daysActive} day${r.daysActive === 1 ? "" : "s"} done · ${r.state === "OFF" ? "switched off" : `ended ${fmtDay(r.expiresAt)}`}`;
    if (r.doneToday > 0) return `${r.doneToday} of ${r.exerciseCount} done today · ${r.daysActive} day${r.daysActive === 1 ? "" : "s"} so far`;
    if (r.lastActivityAt) return `Last done ${ago(r.lastActivityAt)} · ${r.daysActive} day${r.daysActive === 1 ? "" : "s"} so far`;
    return r.openedAt ? "Opened, nothing done yet" : "Not opened yet";
}

export default function ShareExercisesPage() {
    const [rows, setRows] = useState<Row[] | null>(null);
    const [error, setError] = useState<{ code?: string; message: string } | null>(null);

    useEffect(() => {
        apiJson<Row[]>("exercise-links")
            .then(setRows)
            .catch((e: Error & { code?: string }) => setError({ message: e.message, ...(e.code ? { code: e.code } : {}) }));
    }, []);

    const header = (
        <header className="mk-head">
            <div>
                <h1>Share exercises</h1>
                <p className="mk-muted">Send exercises to anyone with a link or QR code, and see how they are getting on.</p>
            </div>
            {!error && <Link href="/pro/share/new" className="btn only-desktop-flex mk-head-btn"><Plus size={18} strokeWidth={2} aria-hidden /> New exercise link</Link>}
        </header>
    );

    if (error) {
        return (
            <div className="mk-page">
                {header}
                <div className="card mk-card">
                    <p className="mk-muted" style={{ margin: 0 }}>
                        {error.code === "NOT_APPROVED" ? "You can share exercises once your profile is approved." : error.message}
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="mk-page sx-page">
            {header}
            <Link href="/pro/share/new" className="btn sx-new only-phone-flex"><Plus size={20} strokeWidth={2} aria-hidden /> New exercise link</Link>

            {rows === null ? (
                <p className="mk-muted">Loading…</p>
            ) : rows.length === 0 ? (
                <div className="card mk-soon">
                    <span className="mk-soon-icon" aria-hidden><Send size={28} strokeWidth={2} /></span>
                    <h2>No links yet</h2>
                    <p className="mk-muted">Pick a few exercises, choose how long they should be done, and send the link to a patient, a relative or a friend.</p>
                    <Link href="/pro/share/new" className="btn">Create your first link</Link>
                </div>
            ) : (
                <section className="card mk-card" aria-label="Your exercise links">
                    <ul className="mk-list sx-list">
                        {rows.map(r => (
                            <li key={r.id}>
                                <Link href={`/pro/share/${r.id}`} className="sx-row">
                                    <div style={{ minWidth: 0, flex: 1 }}>
                                        <div className="sx-row-top">
                                            <span className="mk-name sx-name">{r.label}</span>
                                            <StatusChip tone={LINK_STATE[r.state].tone}>{LINK_STATE[r.state].label}</StatusChip>
                                        </div>
                                        <div className="mk-muted">{r.exerciseCount} exercise{r.exerciseCount === 1 ? "" : "s"} · {r.state === "ACTIVE" ? `until ${fmtDay(r.expiresAt)}` : `sent ${fmtDay(r.createdAt)}`}</div>
                                        <div className="sx-progress">{progressLine(r)}</div>
                                    </div>
                                    <ChevronRight size={20} strokeWidth={2} aria-hidden className="sx-chev" />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
            <p className="mk-help">We email you if someone has not marked any exercise done for {EXERCISE_LINK_INACTIVE_DAYS} days, so you can check on them. Links stop working when their time is up, or when you switch them off.</p>
        </div>
    );
}
