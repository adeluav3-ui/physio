"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// Feedback professionals send about the exercise library. Professionals can only view
// the library; the admin reads their reports here, replies, and makes any change in
// Library.

type Kind = "CORRECTION" | "OBSERVATION" | "ADDITION" | "OTHER";
type Feedback = {
    id: string;
    kind: Kind;
    message: string;
    status: "OPEN" | "RESOLVED";
    adminNote: string | null;
    createdAt: string;
    resolvedAt: string | null;
    exercise: { id: string; csvId: string | null; name: string; region: string; joint: string | null } | null;
    physio: { id: string; name: string; email: string };
};

const KIND_LABEL: Record<Kind, string> = { CORRECTION: "Correction", OBSERVATION: "Observation", ADDITION: "Addition", OTHER: "Other" };
const F = "'Figtree',sans-serif";
const NAVY = "#022449";
const MUTED = "#4f6478";
const fmt = (s: string) => new Date(s).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function AdminLibraryFeedbackPage() {
    const [items, setItems] = useState<Feedback[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<"OPEN" | "RESOLVED" | "ALL">("OPEN");

    useEffect(() => {
        fetch("/api/proxy/library-feedback")
            .then(r => (r.ok ? r.json() : []))
            .then(d => setItems(Array.isArray(d) ? d : []))
            .catch(() => { /* empty */ })
            .finally(() => setLoading(false));
    }, []);

    const counts = { OPEN: items.filter(i => i.status === "OPEN").length, RESOLVED: items.filter(i => i.status === "RESOLVED").length, ALL: items.length };
    const visible = filter === "ALL" ? items : items.filter(i => i.status === filter);

    return (
        <>
            <h1 style={{ font: `700 28px ${F}`, margin: 0 }}>Library feedback</h1>
            <p style={{ font: `400 14px ${F}`, color: MUTED, margin: "4px 0 0" }}>
                Corrections, observations and suggestions from professionals. They can only view the library, so make any change in Library.
            </p>

            <div style={{ display: "flex", gap: 6, marginTop: 18, flexWrap: "wrap" }}>
                {([["OPEN", "Open"], ["RESOLVED", "Resolved"], ["ALL", "All"]] as const).map(([k, label]) => (
                    <button key={k} type="button" onClick={() => setFilter(k)} style={{
                        padding: "6px 14px", borderRadius: 20, border: "1.5px solid",
                        borderColor: filter === k ? NAVY : "#d9e3ec", background: filter === k ? NAVY : "#fff",
                        color: filter === k ? "#fff" : MUTED, font: `500 13px ${F}`, cursor: "pointer",
                    }}>{label} ({counts[k]})</button>
                ))}
            </div>

            <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 12 }}>
                {loading ? (
                    <div className="card" style={{ padding: 40, textAlign: "center", color: MUTED, font: `400 14px ${F}` }}>Loading…</div>
                ) : visible.length === 0 ? (
                    <div className="card" style={{ padding: 40, textAlign: "center", color: MUTED, font: `400 14px ${F}` }}>
                        {filter === "OPEN" ? "No open feedback." : "Nothing here yet."}
                    </div>
                ) : visible.map(f => (
                    <FeedbackRow key={f.id} f={f} onUpdated={u => setItems(prev => prev.map(i => (i.id === u.id ? u : i)))} />
                ))}
            </div>
        </>
    );
}

function FeedbackRow({ f, onUpdated }: { f: Feedback; onUpdated: (f: Feedback) => void }) {
    const [note, setNote] = useState(f.adminNote ?? "");
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState("");

    async function save(status: "OPEN" | "RESOLVED") {
        setSaving(true); setErr("");
        try {
            const r = await fetch(`/api/proxy/library-feedback/${f.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status, adminNote: note.trim() }),
            });
            if (!r.ok) throw new Error("Could not save. Please try again.");
            onUpdated(await r.json());
        } catch (e) {
            setErr((e as Error).message);
        }
        setSaving(false);
    }

    const resolved = f.status === "RESOLVED";
    return (
        <div className="card" style={{ padding: 16, borderLeft: `4px solid ${resolved ? "#bbf7d0" : "#fcd34d"}` }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ font: `700 15px ${F}`, color: NAVY }}>
                    {f.exercise ? `${f.exercise.name}${f.exercise.csvId ? ` (${f.exercise.csvId})` : ""}` : "General feedback / new exercise"}
                </span>
                <span style={{ padding: "1px 8px", borderRadius: 6, font: `600 11px ${F}`, background: "#e8f4fd", color: "#1565c0" }}>{KIND_LABEL[f.kind]}</span>
                <span style={{
                    padding: "1px 8px", borderRadius: 6, font: `600 11px ${F}`,
                    background: resolved ? "#f0fdf4" : "#fdf1d8", color: resolved ? "#166534" : "#92400e",
                }}>{resolved ? "Resolved" : "Open"}</span>
            </div>
            <div style={{ font: `400 12px ${F}`, color: "#7a93a8", marginTop: 4 }}>
                From <a href={`/admin/users/${f.physio.id}`} style={{ color: NAVY }}>{f.physio.name}</a> · {fmt(f.createdAt)}
                {f.exercise && <> · {f.exercise.joint ?? f.exercise.region}</>}
            </div>
            <p style={{ font: `400 14px/1.55 ${F}`, color: "#1f3b57", margin: "10px 0 0", whiteSpace: "pre-line" }}>{f.message}</p>

            <label htmlFor={`note-${f.id}`} style={{ display: "block", font: `600 13px ${F}`, color: NAVY, margin: "14px 0 6px" }}>
                Reply to the professional <span style={{ fontWeight: 400, color: MUTED }}>(optional; they see it, and get it by email when you resolve)</span>
            </label>
            <textarea id={`note-${f.id}`} className="in" rows={2} value={note} maxLength={4000} onChange={e => setNote(e.target.value)}
                placeholder="e.g. Thanks, the dose has been updated." />
            {err && <div role="alert" style={{ marginTop: 8, font: `400 13px ${F}`, color: "#991b1b" }}>{err}</div>}
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                {resolved ? (
                    <>
                        <button type="button" className="btn btn2" disabled={saving} onClick={() => save("RESOLVED")}>Save reply</button>
                        <button type="button" className="btn btn2" disabled={saving} onClick={() => save("OPEN")}>Reopen</button>
                    </>
                ) : (
                    <>
                        <button type="button" className="btn" disabled={saving} onClick={() => save("RESOLVED")}>{saving ? "Saving…" : "Mark resolved"}</button>
                        <button type="button" className="btn btn2" disabled={saving} onClick={() => save("OPEN")}>Save reply</button>
                    </>
                )}
                {f.exercise && (
                    <Link href="/admin/library" className="btn btn2" style={{ textDecoration: "none" }}>Open Library</Link>
                )}
            </div>
            {resolved && f.resolvedAt && (
                <div style={{ font: `400 12px ${F}`, color: "#7a93a8", marginTop: 8 }}>Resolved {fmt(f.resolvedAt)}</div>
            )}
        </div>
    );
}
