"use client";

import { upload } from "@vercel/blob/client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Dumbbell, ImageIcon, MessageSquareText, Send, X } from "lucide-react";
import { BottomSheet } from "@physio/ui";

type Attachment = { url: string; type: "image" | "video"; name: string };
type ChatMsg = { id: string; senderId: string; body: string; attachments: Attachment[]; sentAt: string; sender: { name: string; role: string } };

const QUICK_REPLIES = [
    "Can you show me where it hurts?",
    "Please try the exercise I just sent and tell me how it felt.",
    "Stop if the pain goes above 5 out of 10.",
    "Thank you. Give me a moment to write that down.",
    "I will send your exercise plan at the end of the session.",
];

/**
 * Session chat for chat-mode sessions: messages, a quick-action row (send an
 * exercise to try, send a photo, quick replies) and a composer pinned to the
 * bottom. On phones the panel fills the space under the tabs, so the composer
 * stays above the keyboard.
 */
export const SessionChat = React.memo(function SessionChat({ threadId, myId, onSendExercise }: {
    threadId: string;
    myId: string | null;
    onSendExercise: () => void;
}) {
    const [messages, setMessages] = useState<ChatMsg[]>([]);
    const [body, setBody] = useState("");
    const [pending, setPending] = useState<(Attachment & { localUrl: string })[]>([]);
    const [uploading, setUploading] = useState(false);
    const [sending, setSending] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const [repliesOpen, setRepliesOpen] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const atBottom = useRef(true);
    const lastId = useRef<string | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    const toBottom = (instant = false) => {
        const el = scrollRef.current;
        if (el) el.scrollTo({ top: el.scrollHeight, behavior: instant ? "instant" : "smooth" });
    };

    const load = useCallback(async (initial = false) => {
        if (!initial && document.visibilityState === "hidden") return;
        try {
            const r = await fetch(`/api/proxy/threads/${threadId}/messages`);
            if (!r.ok) return;
            const msgs: ChatMsg[] = await r.json();
            const newest = msgs[msgs.length - 1]?.id ?? null;
            if (newest === lastId.current && !initial) return;
            lastId.current = newest;
            setMessages(msgs);
            if (initial || atBottom.current) setTimeout(() => toBottom(initial), 30);
        } catch { /* keep polling */ }
    }, [threadId]);

    useEffect(() => {
        void load(true);
        const t = setInterval(() => void load(false), 5000);
        return () => clearInterval(t);
    }, [load]);

    async function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        setUploading(true); setErr(null);
        try {
            const blob = await upload(file.name, file, { access: "public", handleUploadUrl: "/api/upload", multipart: true });
            setPending(p => [...p, { url: blob.url, type: file.type.startsWith("video/") ? "video" : "image", name: file.name, localUrl: URL.createObjectURL(file) }]);
        } catch (e2) {
            setErr((e2 as Error).message);
        } finally {
            setUploading(false);
        }
    }

    async function send() {
        const text = body.trim();
        if ((!text && pending.length === 0) || sending) return;
        setSending(true); setErr(null);
        const atts = pending.map(({ localUrl: _l, ...a }) => a);
        const optimistic: ChatMsg = { id: `opt-${Date.now()}`, senderId: myId ?? "", body: text, attachments: pending, sentAt: new Date().toISOString(), sender: { name: "You", role: "PHYSIO" } };
        setBody(""); setPending([]);
        setMessages(m => [...m, optimistic]);
        setTimeout(() => toBottom(), 30);
        try {
            const r = await fetch(`/api/proxy/threads/${threadId}/messages`, {
                method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: text, attachments: atts }),
            });
            if (!r.ok) throw new Error();
            const msg: ChatMsg = await r.json();
            lastId.current = msg.id;
            setMessages(m => m.map(x => (x.id === optimistic.id ? msg : x)));
        } catch {
            setMessages(m => m.filter(x => x.id !== optimistic.id));
            setBody(text); setPending(optimistic.attachments as (Attachment & { localUrl: string })[]);
            setErr("Could not send. Try again.");
        } finally {
            setSending(false);
        }
    }

    const canSend = (body.trim().length > 0 || pending.length > 0) && !sending && !uploading;

    return (
        <div className="sc-root">
            <div ref={scrollRef} className="sc-scroll" onScroll={() => {
                const el = scrollRef.current;
                if (el) atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
            }} aria-live="polite">
                {messages.length === 0 && <p className="muted" style={{ margin: "auto", font: "400 15px 'Figtree',sans-serif" }}>No messages yet. Send the first message.</p>}
                {messages.map(m => {
                    const mine = m.senderId === myId;
                    const atts = Array.isArray(m.attachments) ? (m.attachments as (Attachment & { localUrl?: string })[]) : [];
                    return (
                        <div key={m.id} className={`sc-msg ${mine ? "sc-mine" : ""}`} style={{ opacity: m.id.startsWith("opt-") ? 0.6 : 1 }}>
                            {atts.map((a, i) => a.type === "image"
                                ? <img key={i} src={a.localUrl ?? a.url} alt={a.name} className="sc-att" />
                                : <video key={i} src={a.localUrl ?? a.url} className="sc-att" controls playsInline />)}
                            {m.body.trim() && <div className="sc-bubble">{m.body}</div>}
                            <div className="sc-time">{m.id.startsWith("opt-") ? "Sending…" : new Date(m.sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
                        </div>
                    );
                })}
            </div>

            {pending.length > 0 && (
                <div className="r-scroll-x" style={{ padding: "8px 12px", borderTop: "1px solid var(--line)", background: "#fff" }}>
                    {pending.map((a, i) => (
                        <div key={i} style={{ position: "relative", flex: "none" }}>
                            {a.type === "image" ? <img src={a.localUrl} alt={a.name} style={{ height: 64, borderRadius: 8, display: "block" }} />
                                : <video src={a.localUrl} style={{ height: 64, borderRadius: 8, display: "block" }} />}
                            <button type="button" className="r-icon-btn" aria-label={`Remove ${a.name}`} onClick={() => setPending(p => p.filter((_, j) => j !== i))}
                                style={{ position: "absolute", top: -10, right: -10, background: "#fff", border: "1px solid var(--line)", borderRadius: "50%" }}>
                                <X size={16} strokeWidth={2} aria-hidden />
                            </button>
                        </div>
                    ))}
                </div>
            )}
            {err && <div role="alert" style={{ padding: "6px 16px", background: "#fde8e8", color: "#8f1d1d", font: "500 13px 'Figtree',sans-serif" }}>{err}</div>}

            <div className="sc-composer">
                <div className="r-scroll-x" role="group" aria-label="Quick actions">
                    <button type="button" className="r-pill r-pill-sm" onClick={onSendExercise}><Dumbbell size={16} strokeWidth={2} aria-hidden /> Send exercise to try</button>
                    <button type="button" className="r-pill r-pill-sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
                        <ImageIcon size={16} strokeWidth={2} aria-hidden /> {uploading ? "Uploading…" : "Send photo"}
                    </button>
                    <button type="button" className="r-pill r-pill-sm" onClick={() => setRepliesOpen(true)}><MessageSquareText size={16} strokeWidth={2} aria-hidden /> Quick replies</button>
                </div>
                <input ref={fileRef} type="file" accept="image/*,video/*" className="r-sr-only" tabIndex={-1} aria-hidden onChange={pickFile} />
                <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                    <label style={{ flex: 1, minWidth: 0 }}>
                        <span className="r-sr-only">Message</span>
                        <textarea ref={inputRef} rows={1} value={body} placeholder="Type a message"
                            onChange={e => { setBody(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`; }}
                            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
                            className="r-input" style={{ padding: "12px 14px", resize: "none", lineHeight: 1.4, maxHeight: 120 }} />
                    </label>
                    <button type="button" className="btn" onClick={() => void send()} disabled={!canSend} aria-label="Send message" style={{ width: 48, padding: 0, flex: "none" }}>
                        <Send size={20} strokeWidth={2} aria-hidden />
                    </button>
                </div>
            </div>

            <BottomSheet open={repliesOpen} onClose={() => setRepliesOpen(false)} title="Quick replies" description="Tap one to put it in the message box.">
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }}>
                    {QUICK_REPLIES.map(q => (
                        <button key={q} type="button" className="trial-option" onClick={() => { setBody(q); setRepliesOpen(false); setTimeout(() => inputRef.current?.focus(), 50); }}>{q}</button>
                    ))}
                </div>
            </BottomSheet>
        </div>
    );
});
