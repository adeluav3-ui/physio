"use client";

import { upload } from "@vercel/blob/client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { DailyCallFrame, AudioCallFrame } from "@/components/daily-call";

const ExerciseViewer = dynamic(() => import("@/components/exercise-viewer"), { ssr: false });
import ExerciseMedia, { WatchVideoButton } from "@/components/exercise-media";
import { doseText, FrequencySelect, Stepper } from "@/components/program-item-editor";
import { FREQUENCY_OPTIONS, frequencyLabel } from "@physio/shared";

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

type SessionData = {
    id: string;
    patientId: string;
    type: string;
    mode: string;
    startsAt: string;
    endsAt: string;
    intake: {
        complaint: string;
        bodyRegion: string;
        painScore: number;
        triage: { level: string } | null;
    } | null;
    patient: {
        dob: string | null;
        sex: string | null;
        location: string | null;
        user: { name: string };
    } | null;
    notes: Array<{
        id: string;
        subjective: string | null;
        objective: string | null;
        assessment: string | null;
        plan: string | null;
    }>;
};

type Exercise = {
    id: string;
    name: string;
    region: string;
    videoUrl: string | null;
    cues: string;
    difficulty: number;
    clinicalReview: boolean;
    poseKey: string | null;
    poseData: unknown;
};

type DiagnosticEntry = {
    id: string;
    exerciseId: string;
    sentAt: string;
    feel: "easy" | "okay" | "painful" | null;
    painScore: number | null;
    feedbackNote: string | null;
    feedbackAt: string | null;
    exercise: Exercise;
};

type NoteFields = { subjective: string; objective: string; assessment: string; plan: string };
type PlanItem = { exerciseId: string; name: string; sets: number; reps: number; frequency: string };
type DesktopTab = "notes" | "exercises" | "plan" | "refer";
type MobileTab = "patient" | "note" | "plan" | "chat";

const NAV = "#022449";
const GREEN = "#1b7d0e";
const BLUE = "#076889";
const GROUND = "#f4f8fb";
const MUTED = "#4f6478";
const BORDER = "#d9e3ec";

function useWindowWidth() {
    const [width, setWidth] = useState(1280);
    useEffect(() => {
        setWidth(window.innerWidth);
        const handler = () => setWidth(window.innerWidth);
        window.addEventListener("resize", handler);
        return () => window.removeEventListener("resize", handler);
    }, []);
    return width;
}

type Attachment = { url: string; type: "image" | "video"; name: string };
type ChatMsg = { id: string; senderId: string; body: string; attachments: Attachment[]; sentAt: string; sender: { name: string; role: string } };

const ProChatPanel = React.memo(function ProChatPanel({ threadId, myId }: { threadId: string; myId: string | null }) {
    const [messages, setMessages] = useState<ChatMsg[]>([]);
    const [body, setBody] = useState("");
    const [pendingAtts, setPendingAtts] = useState<(Attachment & { localUrl: string })[]>([]);
    const [uploading, setUploading] = useState(false);
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useState<string | null>(null);
    const [lightbox, setLightbox] = useState<{ src: string; type: "image" | "video" } | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const atBottomRef = useRef(true);
    const lastIdRef = useRef<string | null>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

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
            const msgs: ChatMsg[] = await r.json();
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
        const id = setInterval(() => fetchMessages(false), 5000);
        return () => clearInterval(id);
    }, [fetchMessages]);

    async function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        setUploading(true);
        setSendError(null);
        try {
            const blob = await upload(file.name, file, {
                access: "public",
                handleUploadUrl: "/api/upload",
                multipart: true,
            });
            const isVideo = file.type.startsWith("video/");
            const localUrl = URL.createObjectURL(file);
            setPendingAtts((prev) => [...prev, { url: blob.url, type: isVideo ? "video" : "image", name: file.name, localUrl }]);
        } catch (err) {
            setSendError((err as Error).message);
        } finally {
            setUploading(false);
        }
    }

    async function send() {
        const text = body.trim();
        if ((!text && pendingAtts.length === 0) || sending) return;
        setSending(true);
        setSendError(null);
        const attsToSend = pendingAtts.map(({ localUrl: _, ...a }) => a);
        setBody("");
        setPendingAtts([]);
        if (textareaRef.current) textareaRef.current.style.height = "auto";

        const optimistic: ChatMsg = {
            id: `opt-${Date.now()}`,
            senderId: myId ?? "",
            body: text,
            attachments: pendingAtts,
            sentAt: new Date().toISOString(),
            sender: { name: "You", role: "PHYSIO" },
        };
        setMessages((prev) => [...prev, optimistic]);
        setTimeout(() => scrollToBottom(), 30);

        try {
            const res = await fetch(`/api/proxy/threads/${threadId}/messages`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ body: text, attachments: attsToSend }),
            });
            if (!res.ok) throw new Error(await res.text());
            const msg: ChatMsg = await res.json();
            setMessages((prev) => prev.map((m) => (m.id === optimistic.id ? msg : m)));
            lastIdRef.current = msg.id;
            setTimeout(() => scrollToBottom(), 30);
        } catch {
            setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
            setBody(text);
            setPendingAtts(pendingAtts);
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

    const canSend = (body.trim().length > 0 || pendingAtts.length > 0) && !sending && !uploading;

    return (
        <div style={{ flex: 1, background: "#fff", position: "relative", overflow: "hidden", minHeight: 0, display: "flex", flexDirection: "column" }}>
            <div
                ref={scrollRef}
                onScroll={onScroll}
                style={{ flex: 1, overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: 2, background: "#f0f4f8" }}
            >
                {messages.length === 0 && (
                    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", flex: 1 }}>
                        <span style={{ font: "400 14px 'Figtree',sans-serif", color: MUTED }}>No messages yet. Send the first message.</span>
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
                    const atts: (Attachment & { localUrl?: string })[] = Array.isArray(m.attachments) ? m.attachments : [];
                    return (
                        <div key={m.id} style={{ display: "flex", justifyContent: isMine ? "flex-end" : "flex-start", marginBottom: nextSame ? 2 : 8 }}>
                            <div style={{ maxWidth: "78%", display: "flex", flexDirection: "column", alignItems: isMine ? "flex-end" : "flex-start", gap: 3 }}>
                                {!isMine && !prevSame && (
                                    <span style={{ font: "600 11px 'Figtree',sans-serif", color: MUTED, paddingLeft: 2 }}>{m.sender.name}</span>
                                )}
                                {atts.length > 0 && (
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4, justifyContent: isMine ? "flex-end" : "flex-start", opacity: isOptimistic ? 0.6 : 1 }}>
                                        {atts.map((a, i) => (
                                            <div key={i} style={{ position: "relative", display: "inline-block", borderRadius: 10, overflow: "hidden", border: `1px solid ${BORDER}`, background: "#000" }}>
                                                {a.type === "image"
                                                    ? <img src={a.localUrl ?? a.url} alt={a.name} onClick={() => setLightbox({ src: a.localUrl ?? a.url, type: "image" })} style={{ display: "block", maxWidth: 180, maxHeight: 140, objectFit: "cover", cursor: "zoom-in" }} />
                                                    : <video src={a.localUrl ?? a.url} onClick={() => setLightbox({ src: a.localUrl ?? a.url, type: "video" })} style={{ display: "block", maxWidth: 200, maxHeight: 140, cursor: "pointer" }} playsInline />
                                                }
                                            </div>
                                        ))}
                                    </div>
                                )}
                                {m.body.trim() && (
                                    <div style={{ background: isMine ? NAV : "#fff", color: isMine ? "#fff" : NAV, borderRadius: radius, padding: "9px 13px", font: "400 15px/1.45 'Figtree',sans-serif", whiteSpace: "pre-wrap", wordBreak: "break-word", boxShadow: isMine ? "none" : "0 1px 2px rgba(0,0,0,0.06)", border: isMine ? "none" : `1px solid ${BORDER}`, opacity: isOptimistic ? 0.6 : 1 }}>
                                        {m.body}
                                    </div>
                                )}
                                <div style={{ font: "400 10px 'Figtree',sans-serif", color: MUTED, paddingLeft: isMine ? 0 : 2, paddingRight: isMine ? 2 : 0 }}>
                                    {isOptimistic ? "Sending…" : new Date(m.sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
            {pendingAtts.length > 0 && (
                <div style={{ padding: "8px 14px", background: "#f8fafc", borderTop: `1px solid ${BORDER}`, display: "flex", gap: 8, overflowX: "auto" }}>
                    {pendingAtts.map((a, i) => (
                        <div key={i} style={{ position: "relative", display: "inline-block", borderRadius: 10, overflow: "hidden", border: `1px solid ${BORDER}`, background: "#000" }}>
                            {a.type === "image"
                                ? <img src={a.localUrl} alt={a.name} style={{ display: "block", maxWidth: 120, maxHeight: 100, objectFit: "cover" }} />
                                : <video src={a.localUrl} style={{ display: "block", maxWidth: 140, maxHeight: 100 }} controls playsInline />
                            }
                            <button onClick={() => setPendingAtts((prev) => prev.filter((_, j) => j !== i))} style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: "50%", background: "rgba(0,0,0,0.6)", color: "#fff", border: "none", cursor: "pointer", font: "700 13px sans-serif", display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
                        </div>
                    ))}
                </div>
            )}
            {sendError && (
                <div style={{ padding: "6px 16px", background: "#fef2f2", font: "400 13px 'Figtree',sans-serif", color: "#b91c1c" }}>{sendError}</div>
            )}
            <div style={{ background: "#fff", borderTop: `1px solid ${BORDER}`, padding: "10px 14px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
                {/* Quick actions */}
                <div style={{ display: "flex", gap: 8, overflowX: "auto" }}>
                    <button style={{ display: "inline-flex", alignItems: "center", whiteSpace: "nowrap", minHeight: 40, padding: "0 14px", borderRadius: 99, border: `1px solid ${BORDER}`, background: "#fff", color: NAV, font: "600 13px 'Figtree',sans-serif", cursor: "pointer" }}>
                        Send exercise to try
                    </button>
                    <button style={{ display: "inline-flex", alignItems: "center", whiteSpace: "nowrap", minHeight: 40, padding: "0 14px", borderRadius: 99, border: `1px solid ${BORDER}`, background: "#fff", color: NAV, font: "600 13px 'Figtree',sans-serif", cursor: "pointer" }}>
                        Quick replies
                    </button>
                </div>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
                    <input ref={fileInputRef} type="file" accept="image/*,video/*" style={{ position: "absolute", opacity: 0, width: 0, height: 0, pointerEvents: "none" }} onChange={pickFile} />
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        aria-label="Attach image or video"
                        style={{ width: 40, height: 40, borderRadius: "50%", border: `1.5px solid ${BORDER}`, background: uploading ? "#eef3f8" : "#fff", color: uploading ? MUTED : NAV, cursor: uploading ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
                    >
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
                        </svg>
                    </button>
                    <textarea
                        ref={textareaRef}
                        value={body}
                        onChange={handleBodyChange}
                        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
                        placeholder="Type a message…"
                        rows={1}
                        style={{ flex: 1, border: `1.5px solid ${BORDER}`, borderRadius: 20, padding: "10px 14px", font: "400 16px 'Figtree',sans-serif", color: NAV, resize: "none", outline: "none", lineHeight: 1.4, maxHeight: 120, overflow: "auto", fontFamily: "inherit", transition: "border-color 0.15s" }}
                        onFocus={(e) => { e.currentTarget.style.borderColor = GREEN; }}
                        onBlur={(e) => { e.currentTarget.style.borderColor = BORDER; }}
                    />
                    <button
                        onClick={() => void send()}
                        disabled={!canSend}
                        aria-label="Send"
                        style={{ width: 44, height: 44, borderRadius: "50%", border: "none", background: canSend ? GREEN : "#c8d8e8", color: "#fff", cursor: canSend ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "background 0.15s" }}
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
                        </svg>
                    </button>
                </div>
            </div>

            {lightbox && (
                <div onClick={() => setLightbox(null)} style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(0,0,0,0.92)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
                    <button onClick={() => setLightbox(null)} style={{ position: "absolute", top: 16, right: 16, width: 36, height: 36, borderRadius: "50%", background: "rgba(255,255,255,0.15)", color: "#fff", border: "none", cursor: "pointer", font: "400 22px sans-serif", display: "flex", alignItems: "center", justifyContent: "center" }} aria-label="Close">×</button>
                    {lightbox.type === "image"
                        ? <img src={lightbox.src} alt="" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "100%", maxHeight: "90dvh", objectFit: "contain", borderRadius: 8 }} />
                        : <video src={lightbox.src} controls autoPlay playsInline onClick={(e) => e.stopPropagation()} style={{ maxWidth: "100%", maxHeight: "90dvh", borderRadius: 8, outline: "none" }} />
                    }
                </div>
            )}
        </div>
    );
});

function triageChip(level: string | null | undefined) {
    if (level === "IN_PERSON_REQUIRED") return { label: "Urgent", bg: "#fce4e4", color: "#7f1d1d" };
    if (level === "FLAG") return { label: "Caution", bg: "#fdf1d8", color: "#7a4f00" };
    return { label: "OK", bg: "#e3f4e8", color: "#1d5c34" };
}

function calcAge(dob: string | null | undefined): string {
    if (!dob) return "—";
    return String(Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 3600 * 1000)));
}

function fmtDuration(a: SessionData): string {
    const mins = Math.round(
        (new Date(a.endsAt).getTime() - new Date(a.startsAt).getTime()) / 60_000,
    );
    return `${mins} min`;
}

const IC_MIC = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>
    </svg>
);
const IC_MIC_OFF = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="2" y1="2" x2="22" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" y1="19" x2="12" y2="22"/>
    </svg>
);
const IC_CAM = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>
    </svg>
);
const IC_SHARE = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m9 10 3-3 3 3"/><path d="M12 13V7"/><rect width="20" height="14" x="2" y="3" rx="2"/><path d="M12 17v4"/><path d="M8 21h8"/>
    </svg>
);
const IC_EX = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m6.5 6.5 11 11"/><path d="m21 21-1-1"/><path d="m3 3 1 1"/><path d="m18 22 4-4"/><path d="m2 6 4-4"/><path d="m3 10 7-7"/><path d="m14 21 7-7"/>
    </svg>
);

/** What the patient said after trying each exercise sent during the session. */
function DiagnosticFeedbackList({ items }: { items: DiagnosticEntry[] }) {
    if (items.length === 0) return null;
    const answered = items.filter(d => d.feedbackAt).length;
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ font: "600 12px 'Figtree', sans-serif", color: MUTED, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                Exercises sent to try · {answered} of {items.length} answered
            </div>
            {items.map((d) => {
                const feel = d.feel === "painful" ? { bg: "#fce4e4", fg: "#7f1d1d", label: "Painful" }
                    : d.feel === "easy" ? { bg: "#e3f4e8", fg: "#1d5c34", label: "Easy" }
                    : d.feel === "okay" ? { bg: "#fdf1d8", fg: "#7a4f00", label: "OK" } : null;
                return (
                    <div key={d.id} style={{ padding: "10px 12px", borderRadius: 10, background: d.feedbackAt ? "#fff" : "#f4f8fb", border: `1px solid ${d.feedbackAt ? "#a3d9b1" : BORDER}` }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <div style={{ font: "600 14px 'Figtree', sans-serif", color: NAV }}>{d.exercise.name}</div>
                            {d.feedbackAt ? (
                                <div style={{ display: "flex", alignItems: "center", gap: 8, font: "400 13px 'Figtree', sans-serif" }}>
                                    {feel && <span style={{ padding: "2px 10px", borderRadius: 99, background: feel.bg, color: feel.fg, fontWeight: 700 }}>{feel.label}</span>}
                                    {d.painScore !== null && <span style={{ color: NAV, fontWeight: 600 }}>Pain {d.painScore}/10</span>}
                                </div>
                            ) : (
                                <span style={{ font: "400 13px 'Figtree', sans-serif", color: MUTED }}>Waiting for the patient…</span>
                            )}
                        </div>
                        {d.feedbackNote && (
                            <p style={{ margin: "6px 0 0", font: "400 14px/1.45 'Figtree', sans-serif", color: NAV, whiteSpace: "pre-line" }}>
                                “{d.feedbackNote}”
                            </p>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

export default function PhysioSessionPage() {
    const router = useRouter();
    const params = useParams<{ id: string }>();
    const windowWidth = useWindowWidth();
    const isMobile = windowWidth < 1024;

    const [join, setJoin] = useState<JoinData | null>(null);
    const [session, setSession] = useState<SessionData | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [ending, setEnding] = useState(false);
    const [myId, setMyId] = useState<string | null>(null);
    const [micOn, setMicOn] = useState(true);
    const [cameraOn, setCameraOn] = useState(true);
    const [desktopTab, setDesktopTab] = useState<DesktopTab>("notes");
    const [mobileTab, setMobileTab] = useState<MobileTab>("patient");
    const [timeLeft, setTimeLeft] = useState("--:--");
    const [note, setNote] = useState<NoteFields>({ subjective: "", objective: "", assessment: "", plan: "" });
    const [noteStatus, setNoteStatus] = useState<"idle" | "saving" | "saved">("idle");
    const [exercises, setExercises] = useState<Exercise[]>([]);
    const [exercisesLoaded, setExercisesLoaded] = useState(false);
    const [exSearch, setExSearch] = useState("");
    const [exRegion, setExRegion] = useState("");
    const [referDiscipline, setReferDiscipline] = useState<string>("PHYSIOTHERAPY");
    const [referReason, setReferReason] = useState("");
    const [referUrgency, setReferUrgency] = useState<"ROUTINE" | "SOON" | "URGENT">("ROUTINE");
    const [referShareNote, setReferShareNote] = useState(false);
    const [referSharePlan, setReferSharePlan] = useState(false);
    const [referSent, setReferSent] = useState(false);
    const [referSending, setReferSending] = useState(false);
    const [referError, setReferError] = useState<string | null>(null);
    const [diagnostics, setDiagnostics] = useState<DiagnosticEntry[]>([]);
    const [sendingDx, setSendingDx] = useState<string | null>(null);
    // Feedback that just arrived from the patient, shown as an alert until dismissed.
    const [dxAlert, setDxAlert] = useState<DiagnosticEntry | null>(null);
    const seenFeedbackRef = useRef<Set<string> | null>(null);
    const [chatOpen, setChatOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [screenShareOn, setScreenShareOn] = useState(false);
    const [planItems, setPlanItems] = useState<PlanItem[]>([]);
    const [editPlanId, setEditPlanId] = useState<string | null>(null);
    const [sendingPlan, setSendingPlan] = useState(false);
    const [planSent, setPlanSent] = useState(false);
    const [planError, setPlanError] = useState<string | null>(null);
    const [previewEx, setPreviewEx] = useState<Exercise | null>(null);
    // "Watch video" opens the preview straight onto the video.
    const [previewView, setPreviewView] = useState<"animation" | "video">("animation");
    function openPreview(ex: Exercise, view: "animation" | "video" = "animation") {
        setPreviewView(view);
        setPreviewEx(ex);
    }
    const [showExerciseLibrary, setShowExerciseLibrary] = useState(false);
    const saveTimer = useRef<ReturnType<typeof setTimeout>>();

    const filteredEx = useMemo(() => exercises.filter((ex) => {
        const q = exSearch.toLowerCase();
        const matchQ = !q || ex.name.toLowerCase().includes(q) || ex.region.toLowerCase().includes(q);
        const matchR = !exRegion || ex.region.toLowerCase() === exRegion.toLowerCase();
        return matchQ && matchR;
    }), [exercises, exSearch, exRegion]);
    const regions = useMemo(() => Array.from(new Set(exercises.map((e) => e.region))).slice(0, 6), [exercises]);

    useEffect(() => {
        const id = params.id;
        fetch("/api/proxy/auth/me", { credentials: "include" })
            .then((r) => (r.ok ? r.json() : null))
            .then((u: { id: string } | null) => { if (u) setMyId(u.id); })
            .catch(() => {});
        Promise.all([
            fetch(`/api/proxy/sessions/${id}/join`, { method: "POST", credentials: "include" }).then(async (r) => {
                if (!r.ok) {
                    const b = await r.json().catch(() => ({}));
                    throw new Error((b as { message?: string }).message ?? "Could not join");
                }
                return r.json() as Promise<JoinData>;
            }),
            fetch(`/api/proxy/sessions/${id}`, { credentials: "include" }).then((r) => (r.ok ? (r.json() as Promise<SessionData>) : null)),
        ])
            .then(([j, s]) => {
                setJoin(j);
                if (j.mode === "AUDIO") setCameraOn(false);
                if (j.mode === "CHAT") setMobileTab("chat");
                if (s) setSession(s);
            })
            .catch((e) => setError((e as Error).message));
    }, [params.id]);

    useEffect(() => {
        if (!join) return;
        fetch(`/api/proxy/sessions/${params.id}/notes`)
            .then((r) => (r.ok ? (r.json() as Promise<NoteFields | null>) : null))
            .then((n) => {
                if (n) {
                    setNote({
                        subjective: n.subjective ?? "",
                        objective: n.objective ?? "",
                        assessment: n.assessment ?? "",
                        plan: n.plan ?? "",
                    });
                }
            })
            .catch(() => {});
    }, [join, params.id]);

    useEffect(() => {
        if ((desktopTab !== "exercises" && !showExerciseLibrary) || exercisesLoaded) return;
        fetch("/api/proxy/programs/exercises")
            .then((r) => (r.ok ? (r.json() as Promise<Exercise[]>) : []))
            .then((data) => {
                setExercises(data);
                setExercisesLoaded(true);
            })
            .catch(() => { setExercisesLoaded(true); });
    }, [desktopTab, exercisesLoaded, showExerciseLibrary]);

    useEffect(() => {
        if (!join?.appointment?.endsAt) return;
        const endsAt = new Date(join.appointment.endsAt).getTime();
        const tick = () => {
            const diff = endsAt - Date.now();
            if (diff <= 0) { setTimeLeft("0:00"); return; }
            const m = Math.floor(diff / 60_000);
            const s = Math.floor((diff % 60_000) / 1000);
            setTimeLeft(`${m}:${s.toString().padStart(2, "0")}`);
        };
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, [join?.appointment?.endsAt]);

    const saveNote = useCallback((n: NoteFields) => {
        setNoteStatus("saving");
        fetch("/api/proxy/sessions/notes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ appointmentId: params.id, ...n, outcomeMeasures: {} }),
        })
            .then(() => setNoteStatus("saved"))
            .catch(() => setNoteStatus("idle"));
    }, [params.id]);

    // Patient feedback on exercises sent to try: checked in every kind of session
    // (video, audio and chat).
    useEffect(() => {
        if (!join) return;
        const id = params.id;
        const poll = () => {
            if (document.visibilityState === "hidden") return;
            fetch(`/api/proxy/sessions/${id}/diagnostic`)
                .then((r) => (r.ok ? (r.json() as Promise<DiagnosticEntry[]>) : []))
                .then((list) => {
                    const answered = list.filter((d) => d.feedbackAt);
                    if (seenFeedbackRef.current === null) {
                        // First load: what was already answered is not news.
                        seenFeedbackRef.current = new Set(answered.map((d) => d.id));
                    } else {
                        const fresh = answered.filter((d) => !seenFeedbackRef.current!.has(d.id));
                        fresh.forEach((d) => seenFeedbackRef.current!.add(d.id));
                        if (fresh.length) setDxAlert(fresh[fresh.length - 1]!);
                    }
                    setDiagnostics(list);
                })
                .catch(() => {});
        };
        poll();
        const timer = setInterval(poll, 5000);
        return () => clearInterval(timer);
    }, [join, params.id]);

    async function sendDiagnosticExercise(exerciseId: string) {
        setSendingDx(exerciseId);
        try {
            const r = await fetch(`/api/proxy/sessions/${params.id}/diagnostic`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ exerciseId }),
            });
            if (r.ok) {
                const entry = await r.json() as DiagnosticEntry;
                setDiagnostics((prev) => [...prev, entry]);
            }
        } finally {
            setSendingDx(null);
        }
    }

    function updateNote(field: keyof NoteFields, value: string) {
        const updated = { ...note, [field]: value };
        setNote(updated);
        setNoteStatus("idle");
        clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => saveNote(updated), 3000);
    }

    async function sendPlan() {
        if (!session || planItems.length === 0 || sendingPlan) return;
        setSendingPlan(true);
        setPlanError(null);
        try {
            const res = await fetch("/api/proxy/programs", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    patientId: session.patientId,
                    startsAt: new Date().toISOString(),
                    items: planItems.map((p) => ({
                        exerciseId: p.exerciseId,
                        sets: p.sets,
                        reps: p.reps,
                        holdSeconds: 0,
                        frequency: p.frequency,
                    })),
                }),
            });
            if (res.ok) {
                setPlanSent(true);
                setPlanItems([]);
            } else {
                const b = await res.json().catch(() => ({}));
                setPlanError((b as { message?: string }).message ?? "Could not send plan");
            }
        } finally {
            setSendingPlan(false);
        }
    }

    async function onEnd() {
        setEnding(true);
        await fetch(`/api/proxy/sessions/${params.id}/end`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
        }).catch(() => {});
        router.push(`/pro/session/${params.id}/note`);
    }

    if (error) {
        return (
            <div style={{ display: "flex", minHeight: "100dvh", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center", fontFamily: "'Figtree', system-ui, sans-serif" }}>
                <div>
                    <p style={{ fontSize: 17, fontWeight: 600, color: NAV }}>Can&apos;t join right now</p>
                    <p style={{ marginTop: 8, fontSize: 15, color: MUTED }}>{error}</p>
                    <button onClick={() => router.push("/pro")} style={{ marginTop: 24, color: BLUE, textDecoration: "underline", background: "none", border: "none", cursor: "pointer", fontSize: 15 }}>Go back</button>
                </div>
            </div>
        );
    }

    if (!join) {
        return (
            <div style={{ display: "flex", minHeight: "100dvh", alignItems: "center", justifyContent: "center", fontFamily: "'Figtree', system-ui, sans-serif" }}>
                <p style={{ fontSize: 15, color: MUTED }}>Joining session…</p>
            </div>
        );
    }

    const patient = session?.patient;
    const intake = session?.intake;
    const tc = triageChip(intake?.triage?.level);
    const typeName = session ? (session.type.charAt(0) + session.type.slice(1).toLowerCase()) : "Session";
    const modeLabels: Record<string, string> = { VIDEO: "Video", AUDIO: "Audio", CHAT: "Chat", HOME: "Home visit" };
    const modeName = session ? (modeLabels[session.mode] ?? session.mode) : (join.mode === "AUDIO" ? "Audio" : join.mode === "CHAT" ? "Chat" : "Video");

    // ── NEW FEEDBACK ALERT (shared mobile + desktop) ──────────────────────────
    const feedbackAlert = dxAlert && (
        <div role="status" style={{ position: "fixed", left: "50%", top: 72, transform: "translateX(-50%)", zIndex: 120, width: "min(440px, calc(100vw - 24px))", background: NAV, color: "#fff", borderRadius: 14, padding: "12px 14px", boxShadow: "0 12px 32px rgba(2,36,73,.35)", display: "flex", gap: 12, alignItems: "center" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ font: "700 14px 'Figtree', sans-serif" }}>Patient feedback: {dxAlert.exercise.name}</div>
                <div style={{ font: "400 13px 'Figtree', sans-serif", opacity: .9, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {[dxAlert.feel === "okay" ? "OK" : dxAlert.feel ? dxAlert.feel[0]!.toUpperCase() + dxAlert.feel.slice(1) : null,
                      dxAlert.painScore !== null ? `pain ${dxAlert.painScore}/10` : null,
                      dxAlert.feedbackNote ? `“${dxAlert.feedbackNote}”` : null].filter(Boolean).join(" · ")}
                </div>
            </div>
            <button type="button" onClick={() => { setDxAlert(null); if (isMobile) setMobileTab("patient"); else setDesktopTab("exercises"); }}
                style={{ flexShrink: 0, minHeight: 40, padding: "0 14px", borderRadius: 10, border: 0, background: "#fff", color: NAV, font: "700 14px 'Figtree', sans-serif", cursor: "pointer" }}>
                View
            </button>
            <button type="button" aria-label="Dismiss" onClick={() => setDxAlert(null)}
                style={{ flexShrink: 0, width: 32, height: 32, borderRadius: 8, border: 0, background: "rgba(255,255,255,.15)", color: "#fff", font: "600 18px sans-serif", cursor: "pointer" }}>×</button>
        </div>
    );

    // ── EXERCISE PREVIEW MODAL (shared mobile + desktop) ──────────────────────
    const exercisePreviewModal = previewEx && (
        <div
            onClick={() => setPreviewEx(null)}
            style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(2,36,73,0.72)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{ background: "#fff", borderRadius: 18, padding: 24, width: "100%", maxWidth: 480, boxShadow: "0 24px 64px rgba(2,36,73,0.3)", display: "flex", flexDirection: "column", gap: 16 }}
            >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div>
                        <div style={{ font: "700 17px 'Figtree', sans-serif", color: NAV }}>{previewEx.name}</div>
                        <div style={{ font: "400 13px 'Figtree', sans-serif", color: MUTED, marginTop: 2 }}>{previewEx.region} · Difficulty {previewEx.difficulty}/5</div>
                    </div>
                    <button onClick={() => setPreviewEx(null)} style={{ background: "none", border: "none", cursor: "pointer", color: MUTED, font: "400 24px sans-serif", lineHeight: 1, padding: "0 4px" }} aria-label="Close preview">×</button>
                </div>
                <ExerciseMedia
                    key={previewEx.id + previewView}
                    initial={previewView}
                    name={previewEx.name}
                    poseKey={previewEx.poseKey}
                    poseData={previewEx.poseData}
                    videoUrl={previewEx.videoUrl}
                    fallback={
                        <div style={{ aspectRatio: "4/3", borderRadius: 12, background: "#f0f4f8", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <span style={{ font: "400 14px 'Figtree', sans-serif", color: MUTED }}>No animation or video yet</span>
                        </div>
                    }
                />
                {previewEx.cues && (
                    <div style={{ background: "#f4f8fb", borderRadius: 10, padding: "10px 14px" }}>
                        <div style={{ font: "600 11px 'Figtree', sans-serif", color: MUTED, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 4 }}>Cues</div>
                        <p style={{ font: "400 13px/1.5 'Figtree', sans-serif", color: NAV, margin: 0 }}>{previewEx.cues}</p>
                    </div>
                )}
                <div style={{ display: "flex", gap: 10 }}>
                    <button
                        onClick={() => { void sendDiagnosticExercise(previewEx.id); setPreviewEx(null); }}
                        disabled={diagnostics.some((d) => d.exerciseId === previewEx.id)}
                        style={{ flex: 1, minHeight: 48, borderRadius: 10, border: 0, background: diagnostics.some((d) => d.exerciseId === previewEx.id) ? "#e3f4e8" : GREEN, color: diagnostics.some((d) => d.exerciseId === previewEx.id) ? "#1d5c34" : "#fff", font: "600 15px 'Figtree', sans-serif", cursor: "pointer" }}
                    >
                        {diagnostics.some((d) => d.exerciseId === previewEx.id) ? "Already sent ✓" : "Send to patient to try"}
                    </button>
                    <button
                        onClick={() => {
                            const inPlan = planItems.some(p => p.exerciseId === previewEx.id);
                            if (!inPlan) setPlanItems(prev => [...prev, { exerciseId: previewEx.id, name: previewEx.name, sets: 3, reps: 10, frequency: "Daily" }]);
                            setPreviewEx(null);
                        }}
                        style={{ minHeight: 48, padding: "0 18px", borderRadius: 10, border: `1px solid ${BORDER}`, background: planItems.some(p => p.exerciseId === previewEx.id) ? "#e6f4e1" : "#fff", color: planItems.some(p => p.exerciseId === previewEx.id) ? "#0f5a08" : NAV, font: "600 15px 'Figtree', sans-serif", cursor: "pointer" }}
                    >
                        {planItems.some(p => p.exerciseId === previewEx.id) ? "In plan ✓" : "Add to plan"}
                    </button>
                </div>
            </div>
        </div>
    );

    // ── EXERCISE LIBRARY BOTTOM SHEET (mobile) ────────────────────────────────
    const exerciseLibrarySheet = showExerciseLibrary && (
        <div style={{ position: "fixed", inset: 0, zIndex: 80, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
            <div onClick={() => setShowExerciseLibrary(false)} style={{ flex: 1, background: "rgba(2,36,73,0.4)" }} />
            <div style={{ background: "#fff", borderRadius: "20px 20px 0 0", maxHeight: "75dvh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
                {/* Drag handle */}
                <div style={{ display: "flex", justifyContent: "center", padding: "12px 0 4px" }}>
                    <div style={{ width: 36, height: 4, borderRadius: 99, background: "#c3d1de" }} />
                </div>
                <div style={{ padding: "0 16px 10px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ font: "700 17px 'Figtree', sans-serif", color: NAV }}>Add exercise</div>
                    <button onClick={() => setShowExerciseLibrary(false)} aria-label="Close" style={{ width: 36, height: 36, borderRadius: "50%", border: `1px solid ${BORDER}`, background: "#fff", color: MUTED, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", font: "400 20px sans-serif" }}>×</button>
                </div>
                {/* Search */}
                <div style={{ padding: "0 16px 10px" }}>
                    <input
                        aria-label="Search exercises"
                        value={exSearch}
                        onChange={(e) => setExSearch(e.target.value)}
                        placeholder="Search exercises…"
                        style={{ boxSizing: "border-box", width: "100%", minHeight: 48, border: `1px solid #b4c4d3`, borderRadius: 10, padding: "0 14px", font: "400 16px 'Figtree', sans-serif", color: NAV, outline: "none" }}
                    />
                </div>
                {/* Region chips */}
                <div style={{ display: "flex", gap: 8, overflowX: "auto", padding: "0 16px 10px" }}>
                    <button
                        onClick={() => setExRegion("")}
                        style={{ display: "inline-flex", alignItems: "center", whiteSpace: "nowrap", minHeight: 44, padding: "0 16px", borderRadius: 99, border: `1px solid ${!exRegion ? "#4eb91e" : BORDER}`, background: !exRegion ? "#e6f4e1" : "#fff", color: !exRegion ? "#0f5a08" : NAV, font: "600 15px 'Figtree', sans-serif", cursor: "pointer" }}>
                        All
                    </button>
                    {regions.map((r) => (
                        <button key={r}
                            onClick={() => setExRegion(exRegion === r ? "" : r)}
                            style={{ display: "inline-flex", alignItems: "center", whiteSpace: "nowrap", minHeight: 44, padding: "0 16px", borderRadius: 99, border: `1px solid ${exRegion === r ? "#4eb91e" : BORDER}`, background: exRegion === r ? "#e6f4e1" : "#fff", color: exRegion === r ? "#0f5a08" : NAV, font: "600 15px 'Figtree', sans-serif", cursor: "pointer" }}>
                            {r}
                        </button>
                    ))}
                </div>
                {/* Exercise list */}
                <div style={{ flex: 1, overflowY: "auto", padding: "0 16px 24px" }}>
                    {!exercisesLoaded && <p style={{ font: "400 15px 'Figtree', sans-serif", color: MUTED, padding: "16px 0" }}>Loading exercises…</p>}
                    {exercisesLoaded && filteredEx.length === 0 && <p style={{ font: "400 15px 'Figtree', sans-serif", color: MUTED, padding: "16px 0" }}>No exercises match.</p>}
                    {filteredEx.map((ex, idx) => {
                        const inPlan = planItems.some(p => p.exerciseId === ex.id);
                        return (
                            <div key={ex.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "12px 0", borderTop: idx === 0 ? "none" : `1px solid ${BORDER}` }}>
                                <div style={{ width: 56, height: 56, borderRadius: 10, background: "#e3f1f6", display: "flex", alignItems: "center", justifyContent: "center", color: "#07506b", flexShrink: 0, overflow: "hidden" }}>
                                    {ex.poseKey ? <ExerciseViewer csvId={ex.poseKey} poseOverride={ex.poseData ?? undefined} /> : IC_EX}
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ font: "600 15px 'Figtree', sans-serif", color: NAV }}>{ex.name}</div>
                                    <div style={{ font: "400 13px 'Figtree', sans-serif", color: MUTED, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                        {ex.region}<WatchVideoButton compact videoUrl={ex.videoUrl} onWatch={() => openPreview(ex, "video")} />
                                    </div>
                                </div>
                                <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                                    <button
                                        onClick={() => openPreview(ex)}
                                        style={{ minHeight: 44, padding: "0 12px", borderRadius: 10, border: `1px solid ${BORDER}`, background: "#fff", color: NAV, font: "600 14px 'Figtree', sans-serif", cursor: "pointer" }}>
                                        Preview
                                    </button>
                                    <button
                                        onClick={() => {
                                            if (!inPlan) setPlanItems(prev => [...prev, { exerciseId: ex.id, name: ex.name, sets: 3, reps: 10, frequency: "Daily" }]);
                                            else setPlanItems(prev => prev.filter(p => p.exerciseId !== ex.id));
                                        }}
                                        style={{ minHeight: 44, padding: "0 12px", borderRadius: 10, border: 0, background: inPlan ? "#e3f4e8" : GREEN, color: inPlan ? "#1d5c34" : "#fff", font: "600 14px 'Figtree', sans-serif", cursor: "pointer" }}>
                                        {inPlan ? "✓" : "Add"}
                                    </button>
                                </div>
            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );

    // ══════════════════════════════════════════════════════════════════════════
    // MOBILE LAYOUT
    // ══════════════════════════════════════════════════════════════════════════
    if (isMobile) {
        const mobileTabs: { key: MobileTab; label: string }[] = join.mode === "CHAT"
            ? [{ key: "chat", label: "Chat" }, { key: "patient", label: "Patient" }, { key: "note", label: "Note" }, { key: "plan", label: "Plan" }]
            : [{ key: "patient", label: "Patient" }, { key: "note", label: "Note" }, { key: "plan", label: "Plan" }, { key: "chat", label: "Chat" }];

        const ctlBtn = (active: boolean, danger = false): React.CSSProperties => ({
            width: 44, height: 44, borderRadius: "50%", border: 0,
            background: danger && active ? "#b91c1c" : active ? "#1b7d0e" : "#0b3a6b",
            color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0,
        });

        return (
            <div style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", fontFamily: "'Figtree', system-ui, sans-serif", background: GROUND, color: NAV, overflow: "hidden" }}>
                {/* Brand strip */}
                <div style={{ height: 5, background: "linear-gradient(90deg,#4eb91e 0%,#0eaf90 50%,#076889 100%)", flexShrink: 0 }} />

                {/* Header */}
                <header style={{ background: "#fff", borderBottom: `1px solid ${BORDER}`, padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexShrink: 0 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                            <span style={{ font: "700 17px 'Figtree', sans-serif", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {patient?.user?.name ?? "Patient"}
                            </span>
                            <span style={{ display: "inline-flex", alignItems: "center", padding: "3px 10px", borderRadius: 99, background: "#e3f1f6", color: "#07506b", font: "600 12px 'Figtree', sans-serif", flexShrink: 0 }}>
                                {modeName}
                            </span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, color: MUTED, font: "600 14px 'Figtree', sans-serif", marginTop: 2 }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>
                            </svg>
                            <span style={{ color: NAV, fontVariantNumeric: "tabular-nums" }}>{timeLeft}</span> left
                        </div>
                    </div>
                    <button
                        onClick={onEnd}
                        disabled={ending}
                        style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 44, padding: "0 14px", borderRadius: 10, border: "1px solid #e3b4b4", background: "#fff", color: "#9b1c1c", font: "600 15px 'Figtree', sans-serif", cursor: ending ? "not-allowed" : "pointer", flexShrink: 0 }}
                    >
                        {ending ? "Ending…" : "End session"}
                    </button>
                </header>

                {/* Media area */}
                {join.mode === "VIDEO" && (
                    <div style={{ height: 219, background: NAV, position: "relative", flexShrink: 0, overflow: "hidden" }}>
                        <div style={{ position: "absolute", inset: 0 }}>
                            <DailyCallFrame url={join.roomUrl} token={join.token} micOn={micOn} cameraOn={cameraOn} screenShareOn={screenShareOn} onScreenShareStop={() => setScreenShareOn(false)} chatOpen={chatOpen} onUnreadMessage={() => setUnreadCount((c) => c + 1)} />
                        </div>
                        <div style={{ position: "absolute", left: 12, top: 12, background: "rgba(11,58,107,0.9)", color: "#fff", borderRadius: 99, padding: "3px 10px", font: "600 12px 'Figtree', sans-serif", pointerEvents: "none" }}>
                            {patient?.user?.name ?? "Patient"}
                        </div>
                        <div style={{ position: "absolute", right: 12, top: 12, width: 84, height: 60, borderRadius: 10, background: "#07506b", border: "1px solid #3d6a97", color: "#fff", font: "600 12px 'Figtree', sans-serif", display: "flex", alignItems: "flex-end", padding: 6, pointerEvents: "none" }}>
                            You
                        </div>
                        <div style={{ position: "absolute", left: 0, right: 0, bottom: 12, display: "flex", justifyContent: "center", gap: 12, zIndex: 2 }}>
                            <button onClick={() => setMicOn((v) => !v)} aria-label={micOn ? "Mute microphone" : "Unmute microphone"} style={ctlBtn(!micOn, true)}>
                                {micOn ? IC_MIC : IC_MIC_OFF}
                            </button>
                            <button onClick={() => setCameraOn((v) => !v)} aria-label={cameraOn ? "Turn camera off" : "Turn camera on"} style={ctlBtn(!cameraOn, true)}>
                                {IC_CAM}
                            </button>
                            <button onClick={() => setScreenShareOn((v) => !v)} aria-label="Share screen" style={ctlBtn(screenShareOn)}>
                                {IC_SHARE}
                            </button>
                        </div>
                    </div>
                )}

                {join.mode === "AUDIO" && (
                    <div style={{ height: 300, background: NAV, flexShrink: 0, overflow: "hidden" }}>
                        <AudioCallFrame url={join.roomUrl} token={join.token} micOn={micOn} chatOpen={false} onUnreadMessage={() => setUnreadCount((c) => c + 1)} remoteName={patient?.user?.name ?? "Patient"} />
                    </div>
                )}

                {/* Tab nav */}
                <nav style={{ display: "flex", background: "#fff", borderBottom: `1px solid ${BORDER}`, flexShrink: 0 }} aria-label="Session panels">
                    {mobileTabs.map((t) => (
                        <button
                            key={t.key}
                            onClick={() => { setMobileTab(t.key); if (t.key === "chat") setUnreadCount(0); }}
                            style={{ flex: 1, minHeight: 52, border: 0, background: "#fff", font: "600 15px 'Figtree', sans-serif", borderBottom: `3px solid ${mobileTab === t.key ? "#4eb91e" : "transparent"}`, color: mobileTab === t.key ? "#0f5a08" : MUTED, cursor: "pointer" }}
                        >
                            {t.label}{t.key === "chat" && unreadCount > 0 && mobileTab !== "chat" ? ` (${unreadCount})` : ""}
                        </button>
                    ))}
                </nav>

                {/* Tab content */}
                <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 0 }}>

                    {/* Patient tab */}
                    {mobileTab === "patient" && (
                        <div style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
                            {diagnostics.length > 0 && (
                                <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: "14px 16px" }}>
                                    <DiagnosticFeedbackList items={diagnostics} />
                                </div>
                            )}
                            {intake ? (
                                <>
                                    <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 6 }}>
                                        <div style={{ font: "600 13px 'Figtree', sans-serif", color: MUTED }}>Reason for visit</div>
                                        <div style={{ fontSize: 16, lineHeight: 1.45 }}>{intake.complaint}</div>
                                    </div>
                                    {(intake.triage?.level === "FLAG" || intake.triage?.level === "IN_PERSON_REQUIRED") && (
                                        <div style={{ background: "#fdf1d8", border: "1px solid #ecd9a8", borderRadius: 16, padding: "14px 16px", display: "flex", gap: 12, color: "#7a4f00" }}>
                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }}>
                                                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>
                                            </svg>
                                            <div style={{ fontSize: 15, lineHeight: 1.4 }}>
                                                <b>Flag from intake</b>
                                                {intake.triage?.level === "IN_PERSON_REQUIRED" && <><br />In-person care may be needed.</>}
                                            </div>
                                        </div>
                                    )}
                                    <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 0 }}>
                                        {patient && (
                                            <div style={{ marginBottom: 10 }}>
                                                <div style={{ font: "700 16px 'Figtree', sans-serif" }}>{patient.user.name}</div>
                                                <div style={{ font: "400 14px 'Figtree', sans-serif", color: MUTED }}>
                                                    {calcAge(patient.dob ?? null)}{patient.sex ? ` · ${patient.sex}` : ""}{patient.location ? ` · ${patient.location}` : ""}
                                                </div>
                                            </div>
                                        )}
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderTop: `1px solid ${BORDER}` }}>
                                            <span style={{ color: MUTED, font: "400 15px 'Figtree', sans-serif" }}>Pain score</span>
                                            <b style={{ font: "600 15px 'Figtree', sans-serif" }}>{intake.painScore} / 10</b>
                                        </div>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderTop: `1px solid ${BORDER}` }}>
                                            <span style={{ color: MUTED, font: "400 15px 'Figtree', sans-serif" }}>Body region</span>
                                            <b style={{ font: "600 15px 'Figtree', sans-serif" }}>{intake.bodyRegion}</b>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: "14px 16px", color: MUTED, font: "400 15px 'Figtree', sans-serif" }}>
                                    No intake form completed yet.
                                </div>
                            )}
                            <a
                                href={session ? `/pro/patients/${session.patientId}` : "#"}
                                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 48, padding: "0 18px", borderRadius: 10, border: `1px solid ${BORDER}`, background: "#fff", color: NAV, font: "600 15px 'Figtree', sans-serif", textDecoration: "none" }}
                            >
                                Open full record
                            </a>
                        </div>
                    )}

                    {/* Note tab — S, O, A only; P and sign live on /note page */}
                    {mobileTab === "note" && (
                        <div style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
                            {(["subjective", "objective", "assessment"] as const).map((field) => (
                                <div key={field} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                    <label style={{ font: "600 13px 'Figtree', sans-serif", color: MUTED }} htmlFor={`note-${field}`}>
                                        {field === "subjective" ? "S · Subjective" : field === "objective" ? "O · Objective" : "A · Assessment"}
                                    </label>
                                    <textarea
                                        id={`note-${field}`}
                                        value={note[field]}
                                        onChange={(e) => updateNote(field, e.target.value)}
                                        placeholder={
                                            field === "subjective" ? "Patient's report, symptoms" :
                                            field === "objective" ? "Observed movement, tests" :
                                            "Diagnosis and reasoning"
                                        }
                                        style={{ boxSizing: "border-box", width: "100%", minHeight: 108, border: "1px solid #b4c4d3", borderRadius: 10, padding: 12, font: "400 16px/1.45 'Figtree', sans-serif", color: NAV, resize: "none", outline: "none" }}
                                    />
                                </div>
                            ))}
                            <div style={{ font: "400 13px 'Figtree', sans-serif", color: noteStatus === "saved" ? GREEN : noteStatus === "saving" ? BLUE : MUTED }}>
                                {noteStatus === "saved" ? "Saved just now" : noteStatus === "saving" ? "Saving…" : "Changes save automatically"}
                            </div>
                            <a
                                href={`/pro/session/${params.id}/note`}
                                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 48, padding: "0 18px", borderRadius: 10, border: `1px solid ${BORDER}`, background: "#fff", color: NAV, font: "600 15px 'Figtree', sans-serif", textDecoration: "none" }}
                            >
                                Add P · Plan and sign note →
                            </a>
                        </div>
                    )}

                    {/* Plan tab */}
                    {mobileTab === "plan" && (
                        <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 0 }}>
                            <div style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                    <div style={{ font: "700 17px 'Figtree', sans-serif" }}>Exercise plan</div>
                                    {planItems.length > 0 && (
                                        <span style={{ padding: "3px 10px", borderRadius: 99, background: "#e3f1f6", color: "#07506b", font: "600 12px 'Figtree', sans-serif" }}>
                                            {planItems.length} · draft
                                        </span>
                                    )}
                                </div>

                                {planItems.length > 0 && (
                                    <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: "4px 16px" }}>
                                        {planItems.map((item, idx) => (
                                            <div key={item.exerciseId} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "12px 0", borderTop: idx === 0 ? "none" : `1px solid ${BORDER}` }}>
                                                <div style={{ width: 56, height: 56, borderRadius: 10, background: "#e3f1f6", display: "flex", alignItems: "center", justifyContent: "center", color: "#07506b", flexShrink: 0 }}>
                                                    {IC_EX}
                                                </div>
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <div style={{ font: "600 16px 'Figtree', sans-serif" }}>{item.name}</div>
                                                    <div style={{ font: "400 14px 'Figtree', sans-serif", color: MUTED }}>
                                                        {doseText(item)}
                                                    </div>
                                                    <button type="button" onClick={() => setEditPlanId(editPlanId === item.exerciseId ? null : item.exerciseId)}
                                                        aria-expanded={editPlanId === item.exerciseId}
                                                        style={{ marginTop: 6, minHeight: 36, padding: "0 12px", borderRadius: 8, border: `1px solid ${BORDER}`, background: "#fff", color: NAV, font: "600 13px 'Figtree', sans-serif", cursor: "pointer" }}>
                                                        {editPlanId === item.exerciseId ? "Done" : "Edit sets, reps & frequency"}
                                                    </button>
                                                    {editPlanId === item.exerciseId && (
                                                        <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 10 }}>
                                                            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                                                                <Stepper label="Sets" value={item.sets} min={1} max={20}
                                                                    onChange={(v) => setPlanItems((prev) => prev.map((p) => p.exerciseId === item.exerciseId ? { ...p, sets: v } : p))} />
                                                                <Stepper label="Reps" value={item.reps} min={1} max={100}
                                                                    onChange={(v) => setPlanItems((prev) => prev.map((p) => p.exerciseId === item.exerciseId ? { ...p, reps: v } : p))} />
                                                            </div>
                                                            <FrequencySelect value={item.frequency}
                                                                onChange={(v) => setPlanItems((prev) => prev.map((p) => p.exerciseId === item.exerciseId ? { ...p, frequency: v } : p))} />
                                                            <button type="button" onClick={() => setPlanItems((prev) => prev.filter((p) => p.exerciseId !== item.exerciseId))}
                                                                style={{ alignSelf: "flex-start", background: "none", border: "none", padding: 0, color: "#b91c1c", font: "600 13px 'Figtree', sans-serif", cursor: "pointer" }}>
                                                                Remove from plan
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                                <button
                                                    onClick={() => {
                                                        const ex = exercises.find(e => e.id === item.exerciseId);
                                                        if (ex) openPreview(ex);
                                                    }}
                                                    style={{ minHeight: 44, padding: "0 12px", borderRadius: 10, border: `1px solid ${BORDER}`, background: "#fff", color: NAV, font: "600 14px 'Figtree', sans-serif", cursor: "pointer" }}>
                                                    Preview
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {planItems.length === 0 && (
                                    <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: "16px", color: MUTED, font: "400 15px 'Figtree', sans-serif", textAlign: "center" }}>
                                        No exercises added yet. Tap below to add.
                                    </div>
                                )}

                                <button
                                    onClick={() => setShowExerciseLibrary(true)}
                                    style={{ width: "100%", minHeight: 48, borderRadius: 10, border: `1.5px dashed ${BORDER}`, background: "#fff", color: NAV, font: "600 15px 'Figtree', sans-serif", cursor: "pointer" }}>
                                    + Add exercise
                                </button>

                                {planError && (
                                    <div style={{ font: "400 13px 'Figtree', sans-serif", color: "#b91c1c", padding: "8px 12px", background: "#fee2e2", borderRadius: 8 }}>{planError}</div>
                                )}
                                {planSent && (
                                    <div style={{ font: "400 13px 'Figtree', sans-serif", color: "#1d5c34", padding: "8px 12px", background: "#e3f4e8", borderRadius: 8 }}>Plan sent to patient.</div>
                                )}
                            </div>

                            {/* Sticky plan actions */}
                            <div style={{ background: "#fff", borderTop: `1px solid ${BORDER}`, padding: "12px 16px", paddingBottom: "calc(12px + env(safe-area-inset-bottom))", display: "flex", gap: 10, flexShrink: 0 }}>
                                <button
                                    style={{ flex: 1, minHeight: 48, borderRadius: 10, border: `1px solid ${BORDER}`, background: "#fff", color: NAV, font: "600 15px 'Figtree', sans-serif", cursor: "pointer" }}>
                                    Preview as patient
                                </button>
                                <button
                                    onClick={sendPlan}
                                    disabled={planItems.length === 0 || sendingPlan || planSent}
                                    style={{ flex: 1, minHeight: 48, borderRadius: 10, border: 0, background: planItems.length === 0 || planSent ? "#9db8a0" : GREEN, color: "#fff", font: "600 15px 'Figtree', sans-serif", cursor: planItems.length === 0 || planSent ? "not-allowed" : "pointer" }}>
                                    {sendingPlan ? "Sending…" : planSent ? "Plan sent ✓" : "Send plan"}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Chat tab */}
                    {mobileTab === "chat" && join.mode === "CHAT" && (
                        <ProChatPanel threadId={join.threadId} myId={myId} />
                    )}
                    {mobileTab === "chat" && join.mode !== "CHAT" && (
                        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24, gap: 12 }}>
                            <p style={{ font: "500 15px 'Figtree', sans-serif", color: NAV, margin: 0, textAlign: "center" }}>In-call chat</p>
                            <p style={{ font: "400 14px 'Figtree', sans-serif", color: MUTED, margin: 0, textAlign: "center" }}>Use the chat controls in the video call above.</p>
                            <button
                                onClick={() => setChatOpen((v) => !v)}
                                style={{ minHeight: 44, padding: "0 20px", borderRadius: 10, border: `1px solid ${BORDER}`, background: chatOpen ? "#e6f4e1" : "#fff", color: chatOpen ? "#0f5a08" : NAV, font: "600 15px 'Figtree', sans-serif", cursor: "pointer" }}>
                                {chatOpen ? "Chat open in call" : "Open in-call chat"}
                            </button>
                        </div>
                    )}
                </div>

                {exerciseLibrarySheet}
                {exercisePreviewModal}
                {feedbackAlert}
            </div>
        );
    }

    // ══════════════════════════════════════════════════════════════════════════
    // DESKTOP LAYOUT
    // ══════════════════════════════════════════════════════════════════════════
    const deskTabStyle = (t: DesktopTab): React.CSSProperties => ({
        flex: 1,
        textAlign: "center",
        padding: "12px 4px",
        font: "600 14px 'Figtree', sans-serif",
        color: desktopTab === t ? GREEN : MUTED,
        background: "none",
        border: "none",
        borderBottom: desktopTab === t ? `3px solid ${GREEN}` : "3px solid transparent",
        cursor: "pointer",
    });

    const roundBtn: React.CSSProperties = {
        minWidth: 64, height: 48, padding: "0 14px", borderRadius: 24,
        display: "flex", alignItems: "center", justifyContent: "center",
        background: "#fff", color: NAV, border: "1px solid #c3d1de",
        font: "600 13px 'Figtree', sans-serif", cursor: "pointer",
    };

    return (
        <div style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", fontFamily: "'Figtree', system-ui, sans-serif", background: GROUND, color: NAV, overflow: "hidden" }}>
            {/* Brand strip */}
            <div style={{ height: 5, background: "linear-gradient(90deg,#4eb91e 0%,#0eaf90 50%,#076889 100%)", flexShrink: 0 }} />

            {/* Desktop header */}
            <div style={{ height: 64, flexShrink: 0, background: "#fff", borderBottom: `1px solid ${BORDER}`, display: "flex", alignItems: "center", gap: 16, padding: "0 20px" }}>
                <button onClick={() => router.push("/pro")} style={{ background: "none", border: "none", cursor: "pointer", color: MUTED, display: "flex", alignItems: "center", gap: 4, font: "400 14px 'Figtree', sans-serif" }} aria-label="Back to dashboard">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                    Back
                </button>
                <div>
                    <div style={{ font: "700 16px 'Figtree', sans-serif" }}>{patient?.user?.name ?? "Patient"}</div>
                    <div style={{ font: "400 13px 'Figtree', sans-serif", color: MUTED }}>
                        {typeName} · {modeName}{session ? ` · ${fmtDuration(session)}` : ""}
                    </div>
                </div>
                <span style={{ display: "inline-block", padding: "4px 10px", borderRadius: 99, font: "600 12px 'Figtree', sans-serif", background: "#e3f4e8", color: "#1d5c34", marginLeft: 4 }}>
                    Connected
                </span>
                <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 14 }}>
                    <div style={{ textAlign: "right" }}>
                        <div style={{ font: "600 11px 'Figtree', sans-serif", color: MUTED, textTransform: "uppercase", letterSpacing: "0.04em" }}>Time left</div>
                        <div style={{ font: "700 20px 'Figtree', sans-serif", fontVariantNumeric: "tabular-nums" }}>{timeLeft}</div>
                    </div>
                    <button
                        onClick={onEnd}
                        disabled={ending}
                        style={{ display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 16px", borderRadius: 10, background: ending ? "#999" : "#b42318", color: "#fff", font: "600 14px 'Figtree', sans-serif", border: 0, cursor: ending ? "not-allowed" : "pointer" }}
                    >
                        {ending ? "Ending…" : "End session"}
                    </button>
                </div>
            </div>

            {/* 3-pane body */}
            <div style={{ flex: 1, display: "flex", gap: 16, padding: 16, minHeight: 0, overflow: "hidden" }}>

                {/* Left: patient panel (290px) */}
                <aside style={{ flex: "0 0 290px", background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 14, padding: 18, overflowY: "auto", display: "flex", flexDirection: "column", gap: 0 }}>
                    <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                        <div style={{ width: 48, height: 48, borderRadius: "50%", background: "#cfe3ee", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", font: "700 16px 'Figtree',sans-serif", color: "#07506b" }}>
                            {(patient?.user?.name ?? "P").split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase()}
                        </div>
                        <div>
                            <div style={{ font: "700 17px 'Figtree', sans-serif" }}>{patient?.user?.name ?? "Patient"}</div>
                            <div style={{ font: "400 13px 'Figtree', sans-serif", color: MUTED }}>
                                {calcAge(patient?.dob ?? null)}{patient?.sex ? ` · ${patient.sex}` : ""}{patient?.location ? ` · ${patient.location}` : ""}
                            </div>
                        </div>
                    </div>

                    {intake && (
                        <>
                            {(intake.triage?.level === "FLAG" || intake.triage?.level === "IN_PERSON_REQUIRED") && (
                                <div style={{ marginTop: 14, background: "#fdf1d8", border: "1px solid #ecd9a8", borderRadius: 10, padding: "10px 12px", display: "flex", gap: 8, color: "#7a4f00" }}>
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }}>
                                        <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>
                                    </svg>
                                    <div style={{ font: "600 13px 'Figtree', sans-serif" }}>Flag from intake</div>
                                </div>
                            )}
                            <div style={{ font: "600 12px 'Figtree', sans-serif", color: MUTED, letterSpacing: "0.04em", textTransform: "uppercase", marginTop: 20 }}>Reason for visit</div>
                            <p style={{ font: "500 15px/1.4 'Figtree', sans-serif", marginTop: 4 }}>{intake.complaint}</p>
                            <div style={{ font: "600 12px 'Figtree', sans-serif", color: MUTED, letterSpacing: "0.04em", textTransform: "uppercase", marginTop: 18 }}>Safety check</div>
                            <div style={{ marginTop: 6 }}>
                                <span style={{ display: "inline-block", padding: "4px 10px", borderRadius: 99, font: "600 12px 'Figtree', sans-serif", background: tc.bg, color: tc.color }}>{tc.label}</span>
                            </div>
                            <div style={{ font: "600 12px 'Figtree', sans-serif", color: MUTED, letterSpacing: "0.04em", textTransform: "uppercase", marginTop: 18 }}>Intake answers</div>
                            <div style={{ display: "grid", gap: 8, marginTop: 6, font: "400 14px 'Figtree', sans-serif" }}>
                                <div style={{ display: "flex", justifyContent: "space-between" }}>
                                    <span style={{ color: MUTED }}>Pain now</span>
                                    <b>{intake.painScore} / 10</b>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between" }}>
                                    <span style={{ color: MUTED }}>Body region</span>
                                    <b>{intake.bodyRegion}</b>
                                </div>
                            </div>
                        </>
                    )}

                    <div style={{ font: "600 12px 'Figtree', sans-serif", color: MUTED, letterSpacing: "0.04em", textTransform: "uppercase", marginTop: 18 }}>Note</div>
                    <div style={{ marginTop: 6, font: "400 13px 'Figtree', sans-serif", color: noteStatus === "saved" ? GREEN : noteStatus === "saving" ? BLUE : MUTED }}>
                        {noteStatus === "saved" ? "Saved just now" : noteStatus === "saving" ? "Saving…" : "Not yet saved"}
                    </div>
                    {session && (
                        <a href={`/pro/patients/${session.patientId}`} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", marginTop: 14, minHeight: 40, padding: "0 14px", borderRadius: 10, border: `1px solid ${BORDER}`, background: "#fff", color: NAV, font: "600 13px 'Figtree', sans-serif", textDecoration: "none" }}>
                            Open full record
                        </a>
                    )}
                </aside>

                {/* Center: video / audio / chat */}
                <main style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 12 }}>
                    {join.mode === "CHAT" ? (
                        <ProChatPanel threadId={join.threadId} myId={myId} />
                    ) : (
                        <>
                            <div style={{ flex: 1, borderRadius: 18, background: NAV, position: "relative", overflow: "hidden", minHeight: 0 }}>
                                {join.mode === "AUDIO"
                                    ? <AudioCallFrame url={join.roomUrl} token={join.token} micOn={micOn} chatOpen={chatOpen} onUnreadMessage={() => setUnreadCount((c) => c + 1)} remoteName={session?.patient?.user?.name ?? "Patient"} />
                                    : <DailyCallFrame url={join.roomUrl} token={join.token} micOn={micOn} cameraOn={cameraOn} screenShareOn={screenShareOn} onScreenShareStop={() => setScreenShareOn(false)} chatOpen={chatOpen} onUnreadMessage={() => setUnreadCount((c) => c + 1)} />
                                }
                            </div>
                            <div style={{ display: "flex", justifyContent: "center", gap: 10, flexShrink: 0, paddingBottom: 4 }}>
                                <button onClick={() => setMicOn((v) => !v)} style={{ ...roundBtn, ...(!micOn ? { background: "#fee2e2", color: "#b91c1c", borderColor: "#b91c1c" } : {}) }}>
                                    {micOn ? "Mute" : "Unmute"}
                                </button>
                                {join.mode !== "AUDIO" && (
                                    <>
                                        <button onClick={() => setCameraOn((v) => !v)} style={{ ...roundBtn, ...(!cameraOn ? { background: "#fee2e2", color: "#b91c1c", borderColor: "#b91c1c" } : {}) }}>
                                            {cameraOn ? "Camera" : "No camera"}
                                        </button>
                                        <button onClick={() => setScreenShareOn((v) => !v)} style={{ ...roundBtn, ...(screenShareOn ? { background: "#e6f4e1", borderColor: GREEN, color: "#0f5a08" } : {}) }}>
                                            {screenShareOn ? "Stop share" : "Share screen"}
                                        </button>
                                    </>
                                )}
                                <button onClick={() => { setChatOpen((v) => !v); setUnreadCount(0); }} style={{ ...roundBtn, ...(chatOpen ? { background: "#e6f4e1", borderColor: GREEN, color: "#0f5a08" } : {}), position: "relative" }}>
                                    Chat{unreadCount > 0 && !chatOpen ? ` (${unreadCount})` : ""}
                                </button>
                            </div>
                        </>
                    )}
                </main>

                {/* Right: Note / Exercises / Plan / Refer (380px) */}
                <aside style={{ flex: "0 0 380px", background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 14, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                    <div style={{ display: "flex", borderBottom: `1px solid ${BORDER}`, padding: "0 8px", flexShrink: 0 }}>
                        {(["notes", "exercises", "plan", "refer"] as DesktopTab[]).map((t) => (
                            <button key={t} onClick={() => setDesktopTab(t)} style={deskTabStyle(t)}>
                                {t === "notes" ? "Note" : t === "exercises" ? "Exercises" : t === "plan" ? "Plan" : "Refer"}
                                {t === "plan" && planItems.length > 0 ? ` (${planItems.length})` : ""}
                            </button>
                        ))}
                    </div>

                    <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>

                        {/* Notes tab */}
                        {desktopTab === "notes" && (
                            <div style={{ padding: 16, flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12 }}>
                                {(["subjective", "objective", "assessment", "plan"] as Array<keyof NoteFields>).map((field) => (
                                    <div key={field}>
                                        <label style={{ display: "block", font: "600 12px 'Figtree', sans-serif", color: MUTED, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 4 }}>
                                            {field.charAt(0).toUpperCase() + field.slice(1)}
                                        </label>
                                        <textarea
                                            value={note[field]}
                                            onChange={(e) => updateNote(field, e.target.value)}
                                            rows={3}
                                            placeholder={
                                                field === "subjective" ? "Patient's report, symptoms" :
                                                field === "objective" ? "Observed movement, tests" :
                                                field === "assessment" ? "Diagnosis and reasoning" :
                                                "Treatment plan, next steps"
                                            }
                                            style={{ display: "block", width: "100%", border: "1px solid #b4c4d3", borderRadius: 10, padding: "10px 12px", font: "15px/1.5 'Figtree', sans-serif", background: "#fff", color: NAV, resize: "vertical", minHeight: 72, boxSizing: "border-box" }}
                                        />
                                    </div>
                                ))}
                                <div style={{ font: "400 12px 'Figtree', sans-serif", color: noteStatus === "saved" ? GREEN : MUTED }}>
                                    {noteStatus === "saved" ? "Saved just now" : noteStatus === "saving" ? "Saving…" : "Changes save automatically."}
                                </div>
                            </div>
                        )}

                        {/* Exercises tab */}
                        {desktopTab === "exercises" && (
                            <div style={{ padding: 16, flex: 1, display: "flex", flexDirection: "column", gap: 0, minHeight: 0 }}>
                                <input
                                    aria-label="Search exercises"
                                    value={exSearch}
                                    onChange={(e) => setExSearch(e.target.value)}
                                    placeholder="Search by body area, condition or goal"
                                    style={{ display: "block", width: "100%", minHeight: 42, border: "1px solid #b4c4d3", borderRadius: 10, padding: "0 12px", font: "14px 'Figtree', sans-serif", color: NAV, boxSizing: "border-box" }}
                                />
                                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                                    <button onClick={() => setExRegion("")} style={{ padding: "4px 10px", borderRadius: 99, font: "600 12px 'Figtree', sans-serif", background: !exRegion ? "#e6f4e1" : "#e3f1f6", color: !exRegion ? "#0f5a08" : "#07506b", border: "none", cursor: "pointer" }}>All</button>
                                    {regions.map((r) => (
                                        <button key={r} onClick={() => setExRegion(exRegion === r ? "" : r)} style={{ padding: "4px 10px", borderRadius: 99, font: "600 12px 'Figtree', sans-serif", background: exRegion === r ? "#e6f4e1" : "#e3f1f6", color: exRegion === r ? "#0f5a08" : "#07506b", border: "none", cursor: "pointer" }}>{r}</button>
                                    ))}
                                </div>
                                <div style={{ flex: 1, overflowY: "auto", marginTop: 6 }}>
                                    {!exercisesLoaded && <p style={{ font: "400 14px 'Figtree', sans-serif", color: MUTED, padding: "16px 0" }}>Loading exercises…</p>}
                                    {exercisesLoaded && filteredEx.length === 0 && <p style={{ font: "400 14px 'Figtree', sans-serif", color: MUTED, padding: "16px 0" }}>No exercises match.</p>}
                                    {filteredEx.map((ex) => {
                                        const alreadySent = diagnostics.some((d) => d.exerciseId === ex.id);
                                        const isSending = sendingDx === ex.id;
                                        return (
                                            <div key={ex.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "12px 0", borderTop: "1px solid #e4ebf2" }}>
                                                <div style={{ width: 80, height: 60, borderRadius: 8, background: "#cdddea", flexShrink: 0, overflow: "hidden" }}>
                                                    {ex.poseKey ? <ExerciseViewer csvId={ex.poseKey} poseOverride={ex.poseData ?? undefined} /> : null}
                                                </div>
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <div style={{ font: "600 14px 'Figtree', sans-serif" }}>{ex.name}</div>
                                                    <span style={{ display: "inline-flex", alignItems: "center", padding: "4px 10px", borderRadius: 8, background: "#eef3f8", font: "600 12px 'Figtree', sans-serif", marginTop: 2 }}>{ex.region}</span>
                                                    {" "}<WatchVideoButton compact videoUrl={ex.videoUrl} onWatch={() => openPreview(ex, "video")} />
                                                </div>
                                                <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                                                    <button onClick={() => openPreview(ex)} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 34, padding: "0 12px", borderRadius: 10, background: "#f0f4f8", color: MUTED, border: "1px solid #c3d1de", font: "600 13px 'Figtree', sans-serif", cursor: "pointer" }}>Preview</button>
                                                    <button onClick={() => sendDiagnosticExercise(ex.id)} disabled={isSending || alreadySent} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 34, padding: "0 12px", borderRadius: 10, background: alreadySent ? "#e3f4e8" : isSending ? "#eaf1f8" : "#fff", color: alreadySent ? "#1d5c34" : NAV, border: `1px solid ${alreadySent ? "#a3d9b1" : "#c3d1de"}`, font: "600 13px 'Figtree', sans-serif", cursor: (isSending || alreadySent) ? "default" : "pointer" }}>
                                                        {alreadySent ? "Sent ✓" : isSending ? "…" : "Send to try"}
                                                    </button>
                                                    {(() => {
                                                        const inPlan = planItems.some((p) => p.exerciseId === ex.id);
                                                        return (
                                                            <button onClick={() => setPlanItems((prev) => inPlan ? prev.filter((p) => p.exerciseId !== ex.id) : [...prev, { exerciseId: ex.id, name: ex.name, sets: 3, reps: 10, frequency: "Daily" }])} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 34, padding: "0 12px", borderRadius: 10, background: inPlan ? "#e3f4e8" : GREEN, color: inPlan ? "#1d5c34" : "#fff", border: inPlan ? "1px solid #a3d9b1" : 0, font: "600 13px 'Figtree', sans-serif", cursor: "pointer" }}>
                                                                {inPlan ? "✓ Added" : "Add"}
                                                            </button>
                                                        );
                                                    })()}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                                {diagnostics.length > 0 && (
                                    <div style={{ flexShrink: 0, borderTop: `1px solid ${BORDER}`, paddingTop: 12, maxHeight: "45%", overflowY: "auto" }}>
                                        <DiagnosticFeedbackList items={diagnostics} />
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Plan tab */}
                        {desktopTab === "plan" && (
                            <div style={{ padding: 16, flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
                                {planItems.length === 0 ? (
                                    <div style={{ textAlign: "center", paddingTop: 32 }}>
                                        <p style={{ font: "500 15px 'Figtree', sans-serif", color: NAV }}>No exercises added yet.</p>
                                        <p style={{ font: "400 13px 'Figtree', sans-serif", color: MUTED, marginTop: 4 }}>Go to Exercises and click Add.</p>
                                    </div>
                                ) : planItems.map((item) => (
                                    <div key={item.exerciseId} style={{ background: "#f4f8fb", border: `1px solid #d9e3ec`, borderRadius: 10, padding: "10px 12px" }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                                            <span style={{ font: "600 14px 'Figtree', sans-serif", color: NAV }}>{item.name}</span>
                                            <button onClick={() => setPlanItems((prev) => prev.filter((p) => p.exerciseId !== item.exerciseId))} style={{ background: "none", border: "none", color: "#b91c1c", font: "600 12px 'Figtree', sans-serif", cursor: "pointer" }}>Remove</button>
                                        </div>
                                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
                                            {(["sets", "reps"] as const).map((field) => (
                                                <div key={field}>
                                                    <label style={{ display: "block", font: "600 11px 'Figtree', sans-serif", color: MUTED, textTransform: "uppercase", marginBottom: 2 }}>{field}</label>
                                                    <input type="number" min={1} max={field === "sets" ? 10 : 100} value={item[field]} onChange={(e) => setPlanItems((prev) => prev.map((p) => p.exerciseId === item.exerciseId ? { ...p, [field]: Math.max(1, Number(e.target.value)) } : p))} style={{ width: "100%", border: "1px solid #c3d1de", borderRadius: 8, padding: "5px 8px", font: "14px 'Figtree', sans-serif", color: NAV, boxSizing: "border-box" }} />
                                                </div>
                                            ))}
                                            <div>
                                                <label style={{ display: "block", font: "600 11px 'Figtree', sans-serif", color: MUTED, textTransform: "uppercase", marginBottom: 2 }}>Freq</label>
                                                <select value={frequencyLabel(item.frequency)} onChange={(e) => setPlanItems((prev) => prev.map((p) => p.exerciseId === item.exerciseId ? { ...p, frequency: e.target.value } : p))} style={{ width: "100%", border: "1px solid #c3d1de", borderRadius: 8, padding: "5px 8px", font: "13px 'Figtree', sans-serif", color: NAV }}>
                                                    {FREQUENCY_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {planItems.length > 0 && (
                                    <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 12, display: "flex", gap: 8 }}>
                                        {planError && <div style={{ font: "400 12px 'Figtree', sans-serif", color: "#b91c1c", padding: "6px 10px", background: "#fee2e2", borderRadius: 8 }}>{planError}</div>}
                                        {planSent && <div style={{ font: "400 12px 'Figtree', sans-serif", color: "#1d5c34", padding: "6px 10px", background: "#e3f4e8", borderRadius: 8 }}>Plan sent.</div>}
                                        <button onClick={sendPlan} disabled={sendingPlan || planSent} style={{ flex: 1, minHeight: 44, borderRadius: 10, border: 0, background: planSent ? "#9db8a0" : GREEN, color: "#fff", font: "600 14px 'Figtree', sans-serif", cursor: planSent ? "not-allowed" : "pointer" }}>
                                            {sendingPlan ? "Sending…" : planSent ? "Sent ✓" : "Send plan to patient"}
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Refer tab */}
                        {desktopTab === "refer" && (
                            <div style={{ padding: 16, flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12 }}>
                                {referSent ? (
                                    <div style={{ background: "#e3f4e8", border: "1px solid #a3d9b1", borderRadius: 12, padding: 16 }}>
                                        <p style={{ font: "600 14px 'Figtree', sans-serif", color: "#1d5c34", margin: 0 }}>Referral sent</p>
                                        <p style={{ font: "400 13px 'Figtree', sans-serif", color: "#1d5c34", margin: "4px 0 0" }}>The patient must consent before their information is shared.</p>
                                        <button onClick={() => { setReferSent(false); setReferReason(""); setReferError(null); }} style={{ marginTop: 10, font: "600 13px 'Figtree', sans-serif", color: GREEN, background: "none", border: "none", cursor: "pointer", padding: 0 }}>Send another</button>
                                    </div>
                                ) : (
                                    <>
                                        <p style={{ font: "600 14px 'Figtree', sans-serif", color: NAV, margin: 0 }}>Refer to specialist</p>
                                        <div>
                                            <div style={{ font: "600 12px 'Figtree', sans-serif", color: MUTED, marginBottom: 6 }}>Discipline</div>
                                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                                {([["PHYSIOTHERAPY", "Physio"], ["OCCUPATIONAL_THERAPY", "OT"], ["SPEECH_THERAPY", "Speech"], ["PROSTHETICS", "Prosthetics"], ["ORTHOTICS", "Orthotics"]] as [string, string][]).map(([val, label]) => (
                                                    <button key={val} onClick={() => setReferDiscipline(val)} style={{ padding: "5px 10px", borderRadius: 8, border: referDiscipline === val ? `1.5px solid ${GREEN}` : "1.5px solid #c3d1de", background: referDiscipline === val ? "#e6f4e1" : "#fff", font: "600 12px 'Figtree', sans-serif", color: referDiscipline === val ? "#0f5a08" : NAV, cursor: "pointer" }}>{label}</button>
                                                ))}
                                            </div>
                                        </div>
                                        <div>
                                            <div style={{ font: "600 12px 'Figtree', sans-serif", color: MUTED, marginBottom: 6 }}>Urgency</div>
                                            <div style={{ display: "flex", gap: 6 }}>
                                                {(["ROUTINE", "SOON", "URGENT"] as const).map((u) => (
                                                    <button key={u} onClick={() => setReferUrgency(u)} style={{ padding: "5px 10px", borderRadius: 8, border: referUrgency === u ? `1.5px solid ${u === "URGENT" ? "#b91c1c" : GREEN}` : "1.5px solid #c3d1de", background: referUrgency === u ? (u === "URGENT" ? "#fce4e4" : "#e6f4e1") : "#fff", font: "600 12px 'Figtree', sans-serif", color: referUrgency === u ? (u === "URGENT" ? "#7f1d1d" : "#0f5a08") : NAV, cursor: "pointer" }}>{u}</button>
                                                ))}
                                            </div>
                                        </div>
                                        <div>
                                            <div style={{ font: "600 12px 'Figtree', sans-serif", color: MUTED, marginBottom: 6 }}>Reason *</div>
                                            <textarea value={referReason} onChange={(e) => setReferReason(e.target.value)} rows={4} placeholder="Clinical reason (min 10 characters)" style={{ display: "block", width: "100%", border: "1px solid #b4c4d3", borderRadius: 10, padding: "8px 10px", font: "13px/1.4 'Figtree', sans-serif", color: NAV, background: "#fff", resize: "vertical", boxSizing: "border-box" }} />
                                        </div>
                                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                            <div style={{ font: "600 12px 'Figtree', sans-serif", color: MUTED }}>Share with specialist (patient must consent)</div>
                                            {[{ key: "note", label: "Assessment note", checked: referShareNote, set: setReferShareNote }, { key: "plan", label: "Exercise plan", checked: referSharePlan, set: setReferSharePlan }].map(({ key, label, checked, set }) => (
                                                <label key={key} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                                                    <input type="checkbox" checked={checked} onChange={(e) => set(e.target.checked)} style={{ width: 16, height: 16, accentColor: GREEN }} />
                                                    <span style={{ font: "400 13px 'Figtree', sans-serif", color: NAV }}>{label}</span>
                                                </label>
                                            ))}
                                        </div>
                                        {referError && <p style={{ font: "400 13px 'Figtree', sans-serif", color: "#b91c1c", margin: 0 }}>{referError}</p>}
                                        <button
                                            disabled={referReason.trim().length < 10 || referSending || !session}
                                            onClick={async () => {
                                                if (!session) return;
                                                setReferSending(true);
                                                setReferError(null);
                                                try {
                                                    const res = await fetch("/api/proxy/referrals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ patientId: session.patientId, toDiscipline: referDiscipline, reason: referReason, urgency: referUrgency, shareAssessmentNote: referShareNote, sharePlan: referSharePlan }) });
                                                    if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error((b as { message?: string }).message ?? "Failed"); }
                                                    setReferSent(true);
                                                } catch (e) {
                                                    setReferError((e as Error).message);
                                                } finally {
                                                    setReferSending(false);
                                                }
                                            }}
                                            style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", minHeight: 44, borderRadius: 10, background: referReason.trim().length >= 10 && !referSending ? GREEN : "#9db8a0", color: "#fff", font: "600 14px 'Figtree', sans-serif", border: 0, cursor: referReason.trim().length >= 10 && !referSending ? "pointer" : "not-allowed" }}
                                        >
                                            {referSending ? "Sending…" : "Send referral"}
                                        </button>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                </aside>
            </div>

            {exercisePreviewModal}
            {feedbackAlert}
        </div>
    );
}
