"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

type Message = {
    id: string;
    senderId: string;
    body: string;
    sentAt: string;
    sender: { name: string; role: string };
    hasRedFlag?: boolean;
};

type ThreadInfo = {
    id: string;
    patient: { id: string; name: string };
    physio: { id: string; name: string };
};

const NAV = "#022449";
const GREEN = "#0f6b4a";
const MUTED = "#4f6478";
const BORDER = "#d9e3ec";

function initials(name: string) {
    return name.split(" ").map((p) => p[0]).join("").toUpperCase().slice(0, 2);
}

function fmtTime(iso: string) {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function fmtDay(iso: string) {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return "Today";
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "short" });
}

function dayKey(iso: string) {
    return new Date(iso).toDateString();
}

export default function PatientThreadPage() {
    const params = useParams<{ threadId: string }>();
    const threadId = params.threadId;

    const [messages, setMessages] = useState<Message[]>([]);
    const [thread, setThread] = useState<ThreadInfo | null>(null);
    const [myId, setMyId] = useState<string | null>(null);
    const [body, setBody] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [redFlagShown, setRedFlagShown] = useState(false);
    const [loaded, setLoaded] = useState(false);

    const scrollAreaRef = useRef<HTMLDivElement>(null);
    const atBottomRef = useRef(true);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const lastIdRef = useRef<string | null>(null);

    // Load my identity
    useEffect(() => {
        fetch("/api/auth/me", { credentials: "include" })
            .then((r) => (r.ok ? r.json() : null))
            .then((u: { id: string } | null) => u && setMyId(u.id));
    }, []);

    // Load thread info (participants)
    useEffect(() => {
        fetch(`/api/proxy/threads/${threadId}`, { credentials: "include" })
            .then((r) => (r.ok ? r.json() : null))
            .then((t: ThreadInfo | null) => t && setThread(t));
    }, [threadId]);

    // Track whether user is near the bottom
    function onScroll() {
        const el = scrollAreaRef.current;
        if (!el) return;
        atBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    }

    function scrollToBottom(instant = false) {
        const el = scrollAreaRef.current;
        if (!el) return;
        el.scrollTo({ top: el.scrollHeight, behavior: instant ? "instant" : "smooth" });
    }

    // Poll for new messages every 2.5s
    const fetchMessages = useCallback(async (initial = false) => {
        if (document.visibilityState === "hidden" && !initial) return;
        try {
            const r = await fetch(`/api/proxy/threads/${threadId}/messages`, { credentials: "include" });
            if (!r.ok) return;
            const msgs: Message[] = await r.json();
            setMessages((prev) => {
                const newLast = msgs[msgs.length - 1]?.id ?? null;
                if (newLast === lastIdRef.current && !initial) return prev;
                lastIdRef.current = newLast;
                return msgs;
            });
            if (initial) {
                setLoaded(true);
                // Always scroll to bottom on first load
                setTimeout(() => scrollToBottom(true), 30);
            } else if (atBottomRef.current) {
                setTimeout(() => scrollToBottom(), 30);
            }
        } catch {
            if (initial) setError("Could not load messages.");
        }
    }, [threadId]);

    useEffect(() => {
        fetchMessages(true);
        const id = setInterval(() => fetchMessages(false), 2500);
        return () => clearInterval(id);
    }, [fetchMessages]);

    // Auto-resize textarea
    function handleBodyChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
        setBody(e.target.value);
        const el = e.target;
        el.style.height = "auto";
        el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
    }

    async function send() {
        const text = body.trim();
        if (!text || sending) return;
        setSending(true);
        setError(null);
        setBody("");
        if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
        }
        // Optimistic message
        const optimistic: Message = {
            id: `opt-${Date.now()}`,
            senderId: myId ?? "",
            body: text,
            sentAt: new Date().toISOString(),
            sender: { name: "You", role: "PATIENT" },
        };
        setMessages((prev) => [...prev, optimistic]);
        setTimeout(() => scrollToBottom(), 30);

        try {
            const res = await fetch(`/api/proxy/threads/${threadId}/messages`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ body: text }),
            });
            if (!res.ok) throw new Error(await res.text());
            const msg: Message = await res.json();
            if (msg.hasRedFlag) setRedFlagShown(true);
            // Replace optimistic message with real one
            setMessages((prev) => prev.map((m) => m.id === optimistic.id ? msg : m));
            lastIdRef.current = msg.id;
            setTimeout(() => scrollToBottom(), 30);
        } catch {
            setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
            setBody(text);
            setError("Could not send. Try again.");
        } finally {
            setSending(false);
        }
    }

    const otherName = thread ? thread.physio.name : "Physiotherapist";

    // Group messages by day
    const days: { key: string; label: string; msgs: Message[] }[] = [];
    for (const m of messages) {
        const k = dayKey(m.sentAt);
        const last = days[days.length - 1];
        if (last && last.key === k) {
            last.msgs.push(m);
        } else {
            days.push({ key: k, label: fmtDay(m.sentAt), msgs: [m] });
        }
    }

    return (
        <div style={{ display: "flex", flexDirection: "column", height: "100dvh", fontFamily: "'Figtree',system-ui,sans-serif", background: "#f0f4f8" }}>

            {/* Header */}
            <div style={{ flexShrink: 0, background: "#fff", borderBottom: `1px solid ${BORDER}`, padding: "0 16px", height: 60, display: "flex", alignItems: "center", gap: 12 }}>
                <Link href="/app/messages" style={{ color: NAV, textDecoration: "none", display: "flex", alignItems: "center", padding: "4px 0" }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="15 18 9 12 15 6"/></svg>
                </Link>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#cfe3ee", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", font: "700 13px 'Figtree',sans-serif", color: NAV }}>
                    {initials(otherName)}
                </div>
                <div>
                    <div style={{ font: "700 15px 'Figtree',sans-serif", color: NAV }}>{otherName}</div>
                    <div style={{ font: "400 12px 'Figtree',sans-serif", color: MUTED }}>Physiotherapist</div>
                </div>
            </div>

            {/* Red-flag banner */}
            {redFlagShown && (
                <div style={{ flexShrink: 0, background: "#fef2f2", borderBottom: "1px solid #fca5a5", padding: "10px 16px", font: "400 13px 'Figtree',sans-serif", color: "#b91c1c" }}>
                    <strong>Important:</strong> If you are experiencing a medical emergency, call emergency services immediately (112 or 199). Your physiotherapist has been notified.
                </div>
            )}

            {/* Messages */}
            <div
                ref={scrollAreaRef}
                onScroll={onScroll}
                style={{ flex: 1, overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: 2 }}
            >
                {!loaded && (
                    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", flex: 1 }}>
                        <span style={{ font: "400 14px 'Figtree',sans-serif", color: MUTED }}>Loading…</span>
                    </div>
                )}

                {loaded && messages.length === 0 && (
                    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", flex: 1, flexDirection: "column", gap: 8 }}>
                        <div style={{ width: 48, height: 48, borderRadius: "50%", background: "#cfe3ee", display: "flex", alignItems: "center", justifyContent: "center", font: "700 16px 'Figtree',sans-serif", color: NAV }}>
                            {initials(otherName)}
                        </div>
                        <span style={{ font: "400 14px 'Figtree',sans-serif", color: MUTED }}>No messages yet. Say hello!</span>
                    </div>
                )}

                {days.map((day) => (
                    <div key={day.key} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                        {/* Date separator */}
                        <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "12px 0 8px" }}>
                            <div style={{ flex: 1, height: 1, background: BORDER }} />
                            <span style={{ font: "500 11px 'Figtree',sans-serif", color: MUTED, whiteSpace: "nowrap" }}>{day.label}</span>
                            <div style={{ flex: 1, height: 1, background: BORDER }} />
                        </div>

                        {day.msgs.map((m, idx) => {
                            const isMine = m.senderId === myId;
                            const isOptimistic = m.id.startsWith("opt-");
                            const prevSame = idx > 0 && day.msgs[idx - 1]?.senderId === m.senderId;
                            const nextSame = idx < day.msgs.length - 1 && day.msgs[idx + 1]?.senderId === m.senderId;

                            const radius = isMine
                                ? `${prevSame ? 4 : 16}px 16px 4px ${nextSame ? 4 : 16}px`
                                : `16px ${prevSame ? 4 : 16}px ${nextSame ? 4 : 16}px 4px`;

                            return (
                                <div key={m.id} style={{ display: "flex", justifyContent: isMine ? "flex-end" : "flex-start", marginBottom: nextSame ? 2 : 8 }}>
                                    <div style={{ maxWidth: "72%", display: "flex", flexDirection: "column", alignItems: isMine ? "flex-end" : "flex-start" }}>
                                        <div
                                            style={{
                                                background: isMine ? NAV : "#fff",
                                                color: isMine ? "#fff" : NAV,
                                                borderRadius: radius,
                                                padding: "9px 13px",
                                                font: "400 14px/1.45 'Figtree',sans-serif",
                                                whiteSpace: "pre-wrap",
                                                wordBreak: "break-word",
                                                boxShadow: isMine ? "none" : "0 1px 2px rgba(0,0,0,0.06)",
                                                border: isMine ? "none" : `1px solid ${BORDER}`,
                                                opacity: isOptimistic ? 0.6 : 1,
                                            }}
                                        >
                                            {m.body}
                                        </div>
                                        <div style={{ font: "400 10px 'Figtree',sans-serif", color: MUTED, marginTop: 3, paddingLeft: isMine ? 0 : 2, paddingRight: isMine ? 2 : 0 }}>
                                            {isOptimistic ? "Sending…" : fmtTime(m.sentAt)}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>

            {error && (
                <div style={{ flexShrink: 0, padding: "6px 16px", background: "#fef2f2", font: "400 13px 'Figtree',sans-serif", color: "#b91c1c" }}>
                    {error}
                </div>
            )}

            {/* Input */}
            <div style={{ flexShrink: 0, background: "#fff", borderTop: `1px solid ${BORDER}`, padding: "10px 14px", display: "flex", alignItems: "flex-end", gap: 10 }}>
                <textarea
                    ref={textareaRef}
                    value={body}
                    onChange={handleBodyChange}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
                    placeholder="Message…"
                    rows={1}
                    style={{
                        flex: 1,
                        border: `1.5px solid ${BORDER}`,
                        borderRadius: 20,
                        padding: "9px 14px",
                        font: "400 14px 'Figtree',sans-serif",
                        color: NAV,
                        resize: "none",
                        outline: "none",
                        lineHeight: 1.4,
                        maxHeight: 120,
                        overflow: "auto",
                        transition: "border-color 0.15s",
                        fontFamily: "inherit",
                    }}
                    onFocus={(e) => { e.currentTarget.style.borderColor = GREEN; }}
                    onBlur={(e) => { e.currentTarget.style.borderColor = BORDER; }}
                />
                <button
                    onClick={() => void send()}
                    disabled={sending || !body.trim()}
                    aria-label="Send message"
                    style={{
                        width: 40, height: 40, borderRadius: "50%", border: "none",
                        background: !body.trim() || sending ? "#c8d8e8" : GREEN,
                        color: "#fff", cursor: !body.trim() || sending ? "default" : "pointer",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        flexShrink: 0, transition: "background 0.15s",
                    }}
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
                    </svg>
                </button>
            </div>
        </div>
    );
}
