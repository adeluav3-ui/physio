"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { DailyCallFrame, AudioCallFrame } from "@/components/daily-call";

const ExerciseViewer = dynamic(() => import("@/components/exercise-viewer"), { ssr: false });

type VideoJoinData = {
    mode: "VIDEO" | "AUDIO" | "HOME";
    roomUrl: string;
    token: string;
    appointment: { id: string; startsAt: string; endsAt: string };
};
type ChatJoinData = {
    mode: "CHAT";
    threadId: string;
    appointment: { id: string; startsAt: string; endsAt: string };
};
type JoinData = VideoJoinData | ChatJoinData;

type Message = {
    id: string;
    senderId: string;
    body: string;
    sentAt: string;
    sender: { name: string; role: string };
};

type DiagnosticExercise = {
    id: string;
    exerciseId: string;
    sentAt: string;
    feel: string | null;
    feedbackAt: string | null;
    exercise: {
        id: string;
        name: string;
        region: string;
        videoUrl: string | null;
        cues: string;
        contraindications: string | null;
        poseKey: string | null;
        poseData: unknown;
    };
};

const NAV = "#022449";
const GREEN = "#1b7d0e";
const MUTED = "#4f6478";
const BORDER = "#d9e3ec";

function fmtCountdown(endsAt: string) {
    const diff = new Date(endsAt).getTime() - Date.now();
    if (diff <= 0) return "00:00";
    const m = Math.floor(diff / 60_000);
    const s = Math.floor((diff % 60_000) / 1000);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function fmtTime(iso: string) {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// ── In-session chat panel ─────────────────────────────────────────────────────

function ChatSession({
    appointmentId,
    threadId,
    endsAt,
    myId,
    onEnd,
}: {
    appointmentId: string;
    threadId: string;
    endsAt: string;
    myId: string | null;
    onEnd: () => void;
}) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [body, setBody] = useState("");
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useState<string | null>(null);
    const [countdown, setCountdown] = useState(fmtCountdown(endsAt));
    const scrollRef = useRef<HTMLDivElement>(null);
    const atBottomRef = useRef(true);
    const lastIdRef = useRef<string | null>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    // Countdown ticker
    useEffect(() => {
        const id = setInterval(() => setCountdown(fmtCountdown(endsAt)), 1000);
        return () => clearInterval(id);
    }, [endsAt]);

    function scrollToBottom(instant = false) {
        const el = scrollRef.current;
        if (!el) return;
        el.scrollTo({ top: el.scrollHeight, behavior: instant ? "instant" : "smooth" });
    }

    function onScroll() {
        const el = scrollRef.current;
        if (!el) return;
        atBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    }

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
            if (initial) setTimeout(() => scrollToBottom(true), 30);
            else if (atBottomRef.current) setTimeout(() => scrollToBottom(), 30);
        } catch { /* silent */ }
    }, [threadId]);

    useEffect(() => {
        fetchMessages(true);
        const id = setInterval(() => fetchMessages(false), 2500);
        return () => clearInterval(id);
    }, [fetchMessages]);

    async function send() {
        const text = body.trim();
        if (!text || sending) return;
        setSending(true);
        setSendError(null);
        setBody("");
        if (textareaRef.current) textareaRef.current.style.height = "auto";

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
            setMessages((prev) => prev.map((m) => (m.id === optimistic.id ? msg : m)));
            lastIdRef.current = msg.id;
            setTimeout(() => scrollToBottom(), 30);
        } catch {
            setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
            setBody(text);
            setSendError("Could not send. Try again.");
        } finally {
            setSending(false);
        }
    }

    function handleBodyChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
        setBody(e.target.value);
        const el = e.target;
        el.style.height = "auto";
        el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
    }

    return (
        <div style={{ display: "flex", flexDirection: "column", height: "100dvh", fontFamily: "'Figtree',system-ui,sans-serif", background: "#f0f4f8" }}>
            {/* Header */}
            <div style={{ flexShrink: 0, background: "#fff", borderBottom: `1px solid ${BORDER}`, padding: "0 16px", height: 60, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#22c55e" }} />
                    <span style={{ font: "700 15px 'Figtree',sans-serif", color: NAV }}>Chat session</span>
                    <span style={{ font: "400 13px 'Figtree',sans-serif", color: MUTED }}>· {countdown} left</span>
                </div>
                <button
                    onClick={onEnd}
                    style={{ padding: "7px 16px", borderRadius: 20, background: "#b42318", color: "#fff", border: "none", font: "600 13px 'Figtree',sans-serif", cursor: "pointer" }}
                >
                    End session
                </button>
            </div>

            {/* Messages */}
            <div
                ref={scrollRef}
                onScroll={onScroll}
                style={{ flex: 1, overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: 2 }}
            >
                {messages.length === 0 && (
                    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", flex: 1, flexDirection: "column", gap: 8 }}>
                        <span style={{ font: "400 14px 'Figtree',sans-serif", color: MUTED }}>Session started. Send your first message.</span>
                    </div>
                )}

                {messages.map((m, idx) => {
                    const isMine = m.senderId === myId;
                    const isOptimistic = m.id.startsWith("opt-");
                    const prevSame = idx > 0 && messages[idx - 1]?.senderId === m.senderId;
                    const nextSame = idx < messages.length - 1 && messages[idx + 1]?.senderId === m.senderId;

                    const radius = isMine
                        ? `${prevSame ? 4 : 16}px 16px 4px ${nextSame ? 4 : 16}px`
                        : `16px ${prevSame ? 4 : 16}px ${nextSame ? 4 : 16}px 4px`;

                    return (
                        <div key={m.id} style={{ display: "flex", justifyContent: isMine ? "flex-end" : "flex-start", marginBottom: nextSame ? 2 : 8 }}>
                            <div style={{ maxWidth: "72%", display: "flex", flexDirection: "column", alignItems: isMine ? "flex-end" : "flex-start" }}>
                                {!isMine && !prevSame && (
                                    <span style={{ font: "600 11px 'Figtree',sans-serif", color: MUTED, marginBottom: 2, paddingLeft: 2 }}>{m.sender.name}</span>
                                )}
                                <div style={{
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
                                }}>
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

            {sendError && (
                <div style={{ flexShrink: 0, padding: "6px 16px", background: "#fef2f2", font: "400 13px 'Figtree',sans-serif", color: "#b91c1c" }}>
                    {sendError}
                </div>
            )}

            {/* Input */}
            <div style={{ flexShrink: 0, background: "#fff", borderTop: `1px solid ${BORDER}`, padding: "10px 14px", display: "flex", alignItems: "flex-end", gap: 10 }}>
                <textarea
                    ref={textareaRef}
                    value={body}
                    onChange={handleBodyChange}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
                    placeholder="Message your specialist…"
                    rows={1}
                    style={{
                        flex: 1, border: `1.5px solid ${BORDER}`, borderRadius: 20,
                        padding: "9px 14px", font: "400 14px 'Figtree',sans-serif", color: NAV,
                        resize: "none", outline: "none", lineHeight: 1.4,
                        maxHeight: 120, overflow: "auto", fontFamily: "inherit",
                        transition: "border-color 0.15s",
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

// ── Main page ─────────────────────────────────────────────────────────────────

export default function PatientSessionPage() {
    const router = useRouter();
    const params = useParams<{ id: string }>();

    const [phase, setPhase] = useState<"check" | "joining" | "in-session" | "error">("check");
    const [join, setJoin] = useState<JoinData | null>(null);
    const [myId, setMyId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [camOk, setCamOk] = useState<boolean | null>(null);
    const [micOk, setMicOk] = useState<boolean | null>(null);
    const [netOk] = useState(true);
    const [micOn, setMicOn] = useState(true);
    const [cameraOn, setCameraOn] = useState(true);
    const [sessionMode, setSessionMode] = useState<"VIDEO" | "AUDIO" | "HOME" | "CHAT" | null>(null);
    const previewRef = useRef<HTMLVideoElement>(null);
    const previewStreamRef = useRef<MediaStream | null>(null);
    const [pendingExercise, setPendingExercise] = useState<DiagnosticExercise | null>(null);
    const [dxFeel, setDxFeel] = useState<"easy" | "okay" | "painful" | "">("");
    const [dxPain, setDxPain] = useState(0);
    const [dxNote, setDxNote] = useState("");
    const [dxSubmitting, setDxSubmitting] = useState(false);
    const [chatOpen, setChatOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);

    // Load session mode and current user id
    useEffect(() => {
        fetch(`/api/proxy/sessions/${params.id}`, { credentials: "include" })
            .then((r) => (r.ok ? r.json() : null))
            .then((s: { mode?: string } | null) => {
                if (s?.mode) setSessionMode(s.mode as typeof sessionMode);
            })
            .catch(() => {});
        fetch("/api/proxy/auth/me", { credentials: "include" })
            .then((r) => (r.ok ? r.json() : null))
            .then((u: { id: string } | null) => { if (u) setMyId(u.id); });
    }, [params.id]);

    const isAudio = sessionMode === "AUDIO";
    const isChat = sessionMode === "CHAT";

    // Check devices — skip camera check for audio-only
    useEffect(() => {
        const constraints = isAudio
            ? { audio: true }
            : { video: true, audio: true };
        navigator.mediaDevices
            .getUserMedia(constraints)
            .then((s) => {
                s.getTracks().forEach((t) => t.stop());
                if (!isAudio) setCamOk(true);
                setMicOk(true);
            })
            .catch(() => {
                if (!isAudio) setCamOk(false);
                setMicOk(false);
            });
        if (isAudio) setCamOk(true); // not checked; always "ok" for audio mode
    }, [isAudio]);

    // Live camera preview on device-check screen (video mode only)
    useEffect(() => {
        if (phase !== "check" || camOk !== true || isAudio || isChat) return;
        let cancelled = false;
        navigator.mediaDevices
            .getUserMedia({ video: true })
            .then((stream) => {
                if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
                previewStreamRef.current = stream;
                if (previewRef.current) previewRef.current.srcObject = stream;
            })
            .catch(() => {});
        return () => {
            cancelled = true;
            previewStreamRef.current?.getTracks().forEach((t) => t.stop());
            previewStreamRef.current = null;
        };
    }, [phase, camOk, isAudio, isChat]);

    // Poll for diagnostic exercises during video/audio session
    useEffect(() => {
        if (phase !== "in-session" || isChat) return;
        const id = params.id;
        let seenIds = new Set<string>();

        const poll = () => {
            fetch(`/api/proxy/sessions/${id}/diagnostic`)
                .then((r) => (r.ok ? (r.json() as Promise<DiagnosticExercise[]>) : []))
                .then((entries) => {
                    const pending = entries.find((e) => !e.feedbackAt && !seenIds.has(e.id));
                    if (pending) {
                        seenIds.add(pending.id);
                        setPendingExercise(pending);
                        setDxFeel("");
                        setDxPain(0);
                        setDxNote("");
                    }
                })
                .catch(() => {});
        };

        poll();
        const timer = setInterval(poll, 4000);
        return () => clearInterval(timer);
    }, [phase, params.id, isChat]);

    async function submitDxFeedback() {
        if (!pendingExercise || !dxFeel) return;
        setDxSubmitting(true);
        try {
            await fetch(`/api/proxy/sessions/${params.id}/diagnostic/${pendingExercise.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    feel: dxFeel,
                    ...(dxPain > 0 && { painScore: dxPain }),
                    ...(dxNote.trim() && { feedbackNote: dxNote.trim() }),
                }),
            });
            setPendingExercise(null);
        } finally {
            setDxSubmitting(false);
        }
    }

    function joinSession() {
        if (isAudio) setCameraOn(false);
        previewStreamRef.current?.getTracks().forEach((t) => t.stop());
        previewStreamRef.current = null;
        setPhase("joining");
        fetch(`/api/proxy/sessions/${params.id}/join`, { method: "POST", credentials: "include" })
            .then(async (r) => {
                if (!r.ok) {
                    const b = await r.json().catch(() => ({}));
                    throw new Error((b as { message?: string }).message ?? "Could not join");
                }
                return r.json() as Promise<JoinData>;
            })
            .then((j) => {
                setJoin(j);
                setPhase("in-session");
            })
            .catch((e) => {
                setError((e as Error).message);
                setPhase("error");
            });
    }

    async function leaveSession() {
        await fetch(`/api/proxy/sessions/${params.id}/end`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({}),
        }).catch(() => {});
        router.push(`/app/session/${params.id}/feedback?role=patient`);
    }

    function statusChip(ok: boolean | null) {
        if (ok === null) return { label: "Checking…", bg: "#eef3f8", color: MUTED };
        if (ok) return { label: "Working", bg: "#e3f4e8", color: "#1d5c34" };
        return { label: "Issue detected", bg: "#fee2e2", color: "#b91c1c" };
    }

    // ── Error screen ──────────────────────────────────────────────────────────
    if (phase === "error") {
        return (
            <div style={{ display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "'Figtree', system-ui, sans-serif", textAlign: "center" }}>
                <div>
                    <p style={{ fontSize: 17, fontWeight: 600, color: NAV }}>Can't join right now</p>
                    <p style={{ marginTop: 8, fontSize: 14, color: MUTED }}>{error}</p>
                    <button onClick={() => router.push(`/app/appointments/${params.id}`)} style={{ marginTop: 24, color: "#076889", textDecoration: "underline", background: "none", border: "none", cursor: "pointer", fontSize: 14 }}>Go back</button>
                </div>
            </div>
        );
    }

    // ── CHAT in-session ───────────────────────────────────────────────────────
    if (phase === "in-session" && join?.mode === "CHAT") {
        return (
            <ChatSession
                appointmentId={params.id}
                threadId={join.threadId}
                endsAt={join.appointment.endsAt}
                myId={myId}
                onEnd={leaveSession}
            />
        );
    }

    // ── VIDEO / AUDIO in-session ──────────────────────────────────────────────
    if (phase === "in-session" && join && join.mode !== "CHAT") {
        const rawUrl = pendingExercise?.exercise.videoUrl ?? "";
        const isYouTube = rawUrl.length === 11 && !rawUrl.includes("/");
        const isHttpUrl = rawUrl.startsWith("http");

        return (
            <div style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", background: NAV, fontFamily: "'Figtree', system-ui, sans-serif", overflow: "hidden" }}>
                <div style={{ flex: 1, position: "relative" }}>
                    {join.mode === "AUDIO"
                        ? <AudioCallFrame url={join.roomUrl} token={join.token} micOn={micOn} chatOpen={chatOpen} onUnreadMessage={() => setUnreadCount((c) => c + 1)} remoteName="Your specialist" />
                        : <DailyCallFrame url={join.roomUrl} token={join.token} micOn={micOn} cameraOn={cameraOn} chatOpen={chatOpen} onUnreadMessage={() => setUnreadCount((c) => c + 1)} />
                    }
                </div>
                <div style={{ display: "flex", justifyContent: "center", gap: 12, padding: "20px 0 24px", background: NAV }}>
                    <button
                        onClick={() => setMicOn((v) => !v)}
                        style={{ width: 56, height: 56, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: micOn ? "#fff" : "#fee2e2", color: micOn ? NAV : "#b91c1c", border: micOn ? "1px solid #c3d1de" : "1px solid #b91c1c", font: "600 12px 'Figtree', sans-serif", textAlign: "center", cursor: "pointer" }}>
                        {micOn ? "Mute" : "Unmute"}
                    </button>
                    {/* Camera toggle — hidden for audio-only sessions */}
                    {join.mode !== "AUDIO" && (
                        <button
                            onClick={() => setCameraOn((v) => !v)}
                            style={{ width: 56, height: 56, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: cameraOn ? "#fff" : "#fee2e2", color: cameraOn ? NAV : "#b91c1c", border: cameraOn ? "1px solid #c3d1de" : "1px solid #b91c1c", font: "600 12px 'Figtree', sans-serif", textAlign: "center", cursor: "pointer" }}>
                            {cameraOn ? "Camera" : "No cam"}
                        </button>
                    )}
                    <button
                        onClick={() => { setChatOpen((v) => !v); setUnreadCount(0); }}
                        style={{ width: 56, height: 56, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: chatOpen ? "#e6f4e1" : "#fff", color: chatOpen ? "#0f5a08" : NAV, border: chatOpen ? "1px solid #1b7d0e" : "1px solid #c3d1de", font: "600 12px 'Figtree', sans-serif", textAlign: "center", cursor: "pointer", position: "relative" }}
                    >
                        {unreadCount > 0 && !chatOpen ? (
                            <span style={{ position: "absolute", top: 2, right: 2, width: 16, height: 16, borderRadius: "50%", background: "#b42318", color: "#fff", font: "700 10px 'Figtree', sans-serif", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                {unreadCount > 9 ? "9+" : unreadCount}
                            </span>
                        ) : null}
                        Chat
                    </button>
                    <button
                        onClick={leaveSession}
                        style={{ width: 56, height: 56, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: "#b42318", color: "#fff", border: "none", font: "600 12px 'Figtree', sans-serif", cursor: "pointer" }}
                    >
                        End
                    </button>
                </div>

                {/* ── Diagnostic exercise overlay ── */}
                {pendingExercise && (
                    <div style={{
                        position: "fixed", inset: 0, zIndex: 50,
                        background: "rgba(2,36,73,0.72)",
                        display: "flex", alignItems: "flex-end", justifyContent: "center",
                        padding: 16,
                    }}>
                        <div style={{
                            width: "100%", maxWidth: 480,
                            background: "#fff", borderRadius: "24px 24px 16px 16px",
                            overflow: "hidden", maxHeight: "90vh", display: "flex", flexDirection: "column",
                        }}>
                            <div style={{ padding: "16px 20px 12px", borderBottom: "1px solid #d9e3ec", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <div>
                                    <div style={{ font: "700 17px 'Figtree', sans-serif", color: NAV }}>
                                        {pendingExercise.exercise.name}
                                    </div>
                                    <div style={{ font: "400 13px 'Figtree', sans-serif", color: MUTED, marginTop: 2 }}>
                                        Your specialist wants you to try this movement
                                    </div>
                                </div>
                                <span style={{ padding: "3px 10px", borderRadius: 99, background: "#eef3f8", font: "600 12px 'Figtree', sans-serif", color: MUTED }}>
                                    {pendingExercise.exercise.region}
                                </span>
                            </div>

                            <div style={{ flex: 1, overflowY: "auto" }}>
                                {pendingExercise.exercise.poseKey ? (
                                    <div style={{ padding: "12px 20px 0" }}>
                                        <ExerciseViewer
                                            csvId={pendingExercise.exercise.poseKey}
                                            poseOverride={pendingExercise.exercise.poseData ?? undefined}
                                        />
                                    </div>
                                ) : isYouTube ? (
                                    <iframe
                                        src={`https://www.youtube-nocookie.com/embed/${rawUrl}?autoplay=0&rel=0`}
                                        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                        allowFullScreen
                                        style={{ width: "100%", height: 220, border: 0, display: "block" }}
                                        title={pendingExercise.exercise.name}
                                    />
                                ) : isHttpUrl ? (
                                    <div style={{ width: "100%", background: "#0a0a0a", display: "flex", justifyContent: "center" }}>
                                        <img
                                            src={rawUrl}
                                            alt={pendingExercise.exercise.name}
                                            style={{ maxHeight: 220, maxWidth: "100%", objectFit: "contain", display: "block" }}
                                        />
                                    </div>
                                ) : null}

                                <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
                                    <div>
                                        <div style={{ font: "600 12px 'Figtree', sans-serif", color: MUTED, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 6 }}>Instructions</div>
                                        <p style={{ font: "400 15px/1.5 'Figtree', sans-serif", color: NAV, margin: 0 }}>
                                            {pendingExercise.exercise.cues}
                                        </p>
                                    </div>

                                    {pendingExercise.exercise.contraindications && (
                                        <div style={{ background: "#fdf1d8", border: "1px solid #ecd49b", borderRadius: 10, padding: "10px 14px", font: "400 13px/1.4 'Figtree', sans-serif", color: "#5f3f00" }}>
                                            ⚠ {pendingExercise.exercise.contraindications}
                                        </div>
                                    )}

                                    <div>
                                        <div style={{ font: "600 13px 'Figtree', sans-serif", color: NAV, marginBottom: 8 }}>
                                            Perform the movement, then tell your specialist how it felt:
                                        </div>
                                        <div style={{ display: "flex", gap: 8 }}>
                                            {(["easy", "okay", "painful"] as const).map((f) => (
                                                <button
                                                    key={f}
                                                    onClick={() => setDxFeel(f)}
                                                    style={{
                                                        flex: 1, padding: "11px 8px", borderRadius: 10, textAlign: "center",
                                                        border: dxFeel === f
                                                            ? `2px solid ${f === "painful" ? "#b91c1c" : f === "easy" ? GREEN : "#c8930a"}`
                                                            : "1.5px solid #c3d1de",
                                                        background: dxFeel === f
                                                            ? (f === "painful" ? "#fee2e2" : f === "easy" ? "#e3f4e8" : "#fdf1d8")
                                                            : "#fff",
                                                        color: dxFeel === f
                                                            ? (f === "painful" ? "#7f1d1d" : f === "easy" ? "#1d5c34" : "#7a4f00")
                                                            : NAV,
                                                        font: "600 14px 'Figtree', sans-serif",
                                                        cursor: "pointer",
                                                    }}
                                                >
                                                    {f === "easy" ? "Easy" : f === "okay" ? "OK" : "Painful"}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {(dxFeel === "painful" || dxFeel === "okay") && (
                                        <div>
                                            <div style={{ font: "600 13px 'Figtree', sans-serif", color: NAV, marginBottom: 6 }}>
                                                Pain score: <span style={{ color: dxFeel === "painful" ? "#b91c1c" : NAV }}>{dxPain}/10</span>
                                            </div>
                                            <input
                                                type="range"
                                                min={0}
                                                max={10}
                                                value={dxPain}
                                                onChange={(e) => setDxPain(Number(e.target.value))}
                                                style={{ width: "100%", accentColor: dxFeel === "painful" ? "#b91c1c" : GREEN }}
                                            />
                                            <div style={{ display: "flex", justifyContent: "space-between", font: "400 11px 'Figtree', sans-serif", color: MUTED }}>
                                                <span>No pain</span><span>Worst pain</span>
                                            </div>
                                        </div>
                                    )}

                                    <div>
                                        <input
                                            value={dxNote}
                                            onChange={(e) => setDxNote(e.target.value)}
                                            placeholder="Anything else to tell your specialist? (optional)"
                                            style={{ display: "block", width: "100%", border: "1px solid #c3d1de", borderRadius: 10, padding: "10px 12px", font: "14px 'Figtree', sans-serif", color: NAV, background: "#fff" }}
                                        />
                                    </div>

                                    <button
                                        onClick={submitDxFeedback}
                                        disabled={!dxFeel || dxSubmitting}
                                        style={{
                                            display: "flex", alignItems: "center", justifyContent: "center",
                                            minHeight: 50, borderRadius: 12,
                                            background: dxFeel && !dxSubmitting ? GREEN : "#9db8a0",
                                            color: "#fff",
                                            font: "600 16px 'Figtree', sans-serif",
                                            border: 0,
                                            cursor: dxFeel && !dxSubmitting ? "pointer" : "not-allowed",
                                            marginBottom: 4,
                                        }}
                                    >
                                        {dxSubmitting ? "Sending…" : "Send feedback to specialist"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // ── Waiting room / device check ───────────────────────────────────────────
    const camChip = statusChip(isAudio ? true : camOk);
    const micChip = statusChip(micOk);
    const netChip = statusChip(netOk);
    const isJoining = phase === "joining";

    return (
        <div style={{ minHeight: "100dvh", background: "#e9eff5", display: "flex", alignItems: "flex-start", justifyContent: "center", padding: 16, fontFamily: "'Figtree', system-ui, sans-serif", overflowY: "auto" }}>
            <div style={{ width: "100%", maxWidth: 420, background: "#f4f8fb", borderRadius: 24, overflow: "hidden", display: "flex", flexDirection: "column", marginBlock: "auto" }}>
                <div style={{ padding: "20px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
                    <h1 style={{ font: "700 26px 'Figtree', sans-serif", color: NAV, margin: 0 }}>Almost time</h1>
                    <p style={{ font: "400 16px 'Figtree', sans-serif", color: MUTED, margin: 0, marginTop: -8 }}>
                        {isChat
                            ? "Your chat session is about to start."
                            : isAudio
                            ? "Your audio session is about to start."
                            : "Your session is about to start."}
                    </p>

                    {/* Camera preview — video mode only */}
                    {!isAudio && !isChat && (
                        camOk === true ? (
                            <video
                                ref={previewRef}
                                autoPlay
                                muted
                                playsInline
                                style={{ height: 160, width: "100%", borderRadius: 16, objectFit: "cover", background: "#000" }}
                            />
                        ) : (
                            <div style={{ height: 120, borderRadius: 16, background: "#cdddea", display: "flex", alignItems: "center", justifyContent: "center", color: MUTED }}>
                                <span style={{ font: "500 15px 'Figtree', sans-serif" }}>
                                    {camOk === null ? "Starting camera…" : "Camera unavailable"}
                                </span>
                            </div>
                        )
                    )}

                    {/* Audio mode banner */}
                    {isAudio && (
                        <div style={{ borderRadius: 16, background: "#e3f4e8", border: "1px solid #a7d4b0", padding: "14px 18px", display: "flex", alignItems: "center", gap: 12 }}>
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={GREEN} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>
                            </svg>
                            <div>
                                <div style={{ font: "600 14px 'Figtree', sans-serif", color: "#1d5c34" }}>Audio-only session</div>
                                <div style={{ font: "400 13px 'Figtree', sans-serif", color: "#2d6b3a", marginTop: 2 }}>Camera will not be used</div>
                            </div>
                        </div>
                    )}

                    {/* Chat mode banner */}
                    {isChat && (
                        <div style={{ borderRadius: 16, background: "#e3f4e8", border: "1px solid #a7d4b0", padding: "14px 18px", display: "flex", alignItems: "center", gap: 12 }}>
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={GREEN} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                            </svg>
                            <div>
                                <div style={{ font: "600 14px 'Figtree', sans-serif", color: "#1d5c34" }}>Text-only session</div>
                                <div style={{ font: "400 13px 'Figtree', sans-serif", color: "#2d6b3a", marginTop: 2 }}>No camera or microphone needed</div>
                            </div>
                        </div>
                    )}

                    {/* Device status — not shown for chat sessions */}
                    {!isChat && (
                        <div style={{ background: "#fff", border: "1px solid #d9e3ec", borderRadius: 16, padding: 16, display: "grid", gap: 10, font: "500 15px 'Figtree', sans-serif" }}>
                            {[
                                ...(!isAudio ? [{ label: "Camera", chip: camChip }] : []),
                                { label: "Microphone", chip: micChip },
                                { label: "Connection", chip: netChip },
                            ].map(({ label, chip: c }) => (
                                <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                    <span>{label}</span>
                                    <span style={{ display: "inline-block", padding: "4px 10px", borderRadius: 99, font: "600 12px 'Figtree', sans-serif", background: c.bg, color: c.color }}>
                                        {c.label}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}

                    {!isAudio && !isChat && (
                        <p style={{ font: "400 14px/1.5 'Figtree', sans-serif", color: MUTED, margin: 0 }}>
                            Weak connection? You can switch to audio only.
                        </p>
                    )}

                    <div style={{ display: "grid", gap: 10, marginTop: "auto" }}>
                        <button
                            onClick={joinSession}
                            disabled={isJoining}
                            style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 50, borderRadius: 12, background: isJoining ? "#999" : GREEN, color: "#fff", font: "600 16px 'Figtree', sans-serif", border: 0, cursor: isJoining ? "not-allowed" : "pointer" }}
                        >
                            {isJoining ? "Joining…" : isChat ? "Start chat" : isAudio ? "Start audio call" : "Join session"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
