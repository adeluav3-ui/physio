"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Thread = {
    id: string;
    physio: { name: string };
    messages: { body: string; sentAt: string; senderId: string }[];
    updatedAt: string;
};

const NAV = "#022449";
const MUTED = "#4f6478";
const BORDER = "#d9e3ec";

function initials(name: string) {
    return name.split(" ").map((p) => p[0]).join("").toUpperCase().slice(0, 2);
}

function fmtRelTime(iso: string) {
    const diff = Date.now() - new Date(iso).getTime();
    const m = Math.floor(diff / 60_000);
    if (m < 1) return "just now";
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24);
    if (d < 7) return d === 1 ? "yesterday" : `${d}d ago`;
    return new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
}

export default function PatientMessagesPage() {
    const [threads, setThreads] = useState<Thread[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetch("/api/proxy/threads", { credentials: "include" })
            .then((r) => (r.ok ? r.json() : Promise.reject(r.statusText)))
            .then(setThreads)
            .catch(() => setError("Could not load messages."))
            .finally(() => setLoading(false));
    }, []);

    return (
        <div style={{ maxWidth: 600, margin: "0 auto", padding: "0 0 32px", fontFamily: "'Figtree',system-ui,sans-serif", color: NAV }}>
            <div style={{ padding: "24px 20px 16px", borderBottom: `1px solid ${BORDER}` }}>
                <h1 style={{ font: "700 22px 'Figtree',sans-serif", margin: 0 }}>Messages</h1>
            </div>

            {loading && (
                <div style={{ padding: "48px 20px", textAlign: "center" }}>
                    <span style={{ font: "400 14px 'Figtree',sans-serif", color: MUTED }}>Loading…</span>
                </div>
            )}

            {error && (
                <div style={{ margin: "16px 20px", padding: "10px 14px", background: "#fef2f2", borderRadius: 8, font: "400 14px 'Figtree',sans-serif", color: "#b91c1c" }}>
                    {error}
                </div>
            )}

            {!loading && !error && threads.length === 0 && (
                <div style={{ padding: "60px 20px", textAlign: "center" }}>
                    <div style={{ font: "400 15px 'Figtree',sans-serif", color: MUTED }}>
                        No conversations yet.
                    </div>
                    <div style={{ font: "400 13px 'Figtree',sans-serif", color: MUTED, marginTop: 4 }}>
                        Your physiotherapist can start a thread from your appointment.
                    </div>
                </div>
            )}

            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {threads.map((t) => {
                    const last = t.messages[0];
                    return (
                        <li key={t.id} style={{ borderBottom: `1px solid ${BORDER}` }}>
                            <Link
                                href={`/app/messages/${t.id}`}
                                style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 20px", textDecoration: "none", color: "inherit", background: "#fff" }}
                            >
                                <div style={{ width: 44, height: 44, borderRadius: "50%", background: "#cfe3ee", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", font: "700 15px 'Figtree',sans-serif", color: NAV }}>
                                    {initials(t.physio.name)}
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                                        <span style={{ font: "600 15px 'Figtree',sans-serif", color: NAV, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                            {t.physio.name}
                                        </span>
                                        {last && (
                                            <span style={{ font: "400 11px 'Figtree',sans-serif", color: MUTED, flexShrink: 0 }}>
                                                {fmtRelTime(last.sentAt)}
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ font: "400 13px 'Figtree',sans-serif", color: MUTED, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                        {last ? last.body : <em>No messages yet</em>}
                                    </div>
                                </div>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
