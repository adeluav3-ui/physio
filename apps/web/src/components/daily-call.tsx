"use client";

import {
    DailyProvider,
    useDaily,
    useParticipantIds,
    DailyVideo,
    DailyAudio,
    useLocalSessionId,
    useDailyEvent,
} from "@daily-co/daily-react";
import { useEffect, useRef, useState } from "react";

// ── Audio-only call UI ────────────────────────────────────────────────────────

const AUDIO_STYLES = `
@keyframes sb0 { 0%{height:4px} 100%{height:20px} }
@keyframes sb1 { 0%{height:4px} 100%{height:14px} }
@keyframes sb2 { 0%{height:4px} 100%{height:24px} }
@keyframes sb3 { 0%{height:4px} 100%{height:12px} }
@keyframes sb4 { 0%{height:4px} 100%{height:18px} }
@keyframes sb5 { 0%{height:4px} 100%{height:22px} }
@keyframes sb6 { 0%{height:4px} 100%{height:10px} }
@keyframes ring { 0%{transform:scale(1);opacity:.35} 100%{transform:scale(1.55);opacity:0} }
`;

function SoundWave({ speaking, muted }: { speaking: boolean; muted?: boolean }) {
    const delays = [0, 0.12, 0.05, 0.19, 0.08, 0.15, 0.03];
    return (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 3, height: 28 }}>
            {delays.map((d, i) => (
                <div
                    key={i}
                    style={{
                        width: 3,
                        height: 4,
                        borderRadius: 2,
                        background: muted ? "rgba(255,255,255,0.2)" : speaking ? "#4EB91E" : "rgba(255,255,255,0.35)",
                        animation: speaking && !muted ? `sb${i} ${0.55 + i * 0.04}s ease-in-out ${d}s infinite alternate` : "none",
                    }}
                />
            ))}
        </div>
    );
}

function AudioParticipantCard({
    name, speaking, muted, waiting,
}: {
    name: string; speaking: boolean; muted?: boolean; waiting?: boolean;
}) {
    const initials = name.split(" ").map((w) => w[0] ?? "").slice(0, 2).join("").toUpperCase() || "?";
    return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, minWidth: 120 }}>
            <div style={{ position: "relative" }}>
                {speaking && !muted && (
                    <div style={{
                        position: "absolute", inset: -8,
                        borderRadius: "50%", border: "2px solid #4EB91E",
                        animation: "ring 1.2s ease-out infinite",
                    }} />
                )}
                <div style={{
                    width: 88, height: 88, borderRadius: "50%",
                    background: waiting ? "rgba(255,255,255,0.08)" : speaking && !muted ? "rgba(78,185,30,0.18)" : "rgba(255,255,255,0.12)",
                    border: speaking && !muted ? "2.5px solid #4EB91E" : "2.5px solid rgba(255,255,255,0.18)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    font: "700 26px 'Figtree',sans-serif", color: "#fff",
                    transition: "border-color .3s, background .3s",
                }}>
                    {waiting ? (
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" strokeLinecap="round">
                            <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                        </svg>
                    ) : initials}
                </div>
            </div>
            <div style={{ font: "600 15px 'Figtree',sans-serif", color: "#fff", textAlign: "center", maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {waiting ? "Waiting to join…" : name}
            </div>
            {!waiting && (
                muted ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: 99, background: "rgba(185,28,28,0.3)", border: "1px solid rgba(185,28,28,0.5)" }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ff8080" strokeWidth="2.5" strokeLinecap="round">
                            <line x1="1" y1="1" x2="23" y2="23"/>
                            <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/>
                            <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/>
                        </svg>
                        <span style={{ font: "600 12px 'Figtree',sans-serif", color: "#ff8080" }}>Muted</span>
                    </div>
                ) : (
                    <SoundWave speaking={speaking} />
                )
            )}
        </div>
    );
}

function AudioCallContent({ micOn, chatOpen, onUnreadMessage, remoteName, localName }: {
    micOn: boolean; chatOpen: boolean;
    onUnreadMessage: (() => void) | undefined;
    remoteName: string; localName: string;
}) {
    const daily = useDaily();
    const localId = useLocalSessionId();
    const remoteIds = useParticipantIds({ filter: "remote" });
    const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [draft, setDraft] = useState("");
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const onUnreadRef = useRef(onUnreadMessage);
    useEffect(() => { onUnreadRef.current = onUnreadMessage; }, [onUnreadMessage]);

    useEffect(() => {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        daily?.join({ startAudioOff: !micOn, startVideoOff: true });
        return () => { void daily?.leave(); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [daily]);

    useEffect(() => {
        if (!localId || !daily) return;
        daily.setLocalAudio(micOn);
    }, [daily, localId, micOn]);

    useDailyEvent("active-speaker-change", (evt) => {
        const e = evt as { activeSpeaker?: { peerId: string } };
        setActiveSpeakerId(e.activeSpeaker?.peerId ?? null);
    });

    useDailyEvent("app-message", (evt) => {
        const data = (evt as { data?: { text?: string } }).data;
        if (typeof data?.text === "string") {
            setMessages((prev) => [...prev, {
                id: `${Date.now()}-${Math.random()}`,
                text: data.text!,
                fromLocal: false,
                time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            }]);
            onUnreadRef.current?.();
        }
    });

    useEffect(() => {
        if (chatOpen) messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, chatOpen]);

    function sendMessage() {
        const text = draft.trim();
        if (!text || !daily) return;
        daily.sendAppMessage({ text }, "*");
        setMessages((prev) => [...prev, { id: `${Date.now()}-local`, text, fromLocal: true, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }]);
        setDraft("");
    }

    const remoteJoined = remoteIds.length > 0;
    const localSpeaking = !!localId && activeSpeakerId === localId;
    const remoteSpeaking = remoteJoined && activeSpeakerId === remoteIds[0];

    return (
        <div style={{ position: "relative", height: "100%", width: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#022449", overflow: "hidden" }}>
            <style>{AUDIO_STYLES}</style>
            <DailyAudio />

            {/* Participant cards */}
            <div style={{ display: "flex", gap: 40, alignItems: "center", justifyContent: "center", padding: "0 24px" }}>
                <AudioParticipantCard name={localName} speaking={localSpeaking} muted={!micOn} />
                <div style={{ width: 1, height: 80, background: "rgba(255,255,255,0.1)" }} />
                <AudioParticipantCard name={remoteName} speaking={remoteSpeaking} waiting={!remoteJoined} />
            </div>

            {/* Chat overlay — same dark bottom sheet as video call */}
            {chatOpen && (
                <div style={{
                    position: "absolute", bottom: 0, left: 0, right: 0,
                    height: "52%", minHeight: 260, maxHeight: 420,
                    background: "rgba(10,20,36,0.96)", backdropFilter: "blur(16px)",
                    display: "flex", flexDirection: "column",
                    fontFamily: "'Figtree',system-ui,sans-serif",
                    borderTop: "1px solid rgba(255,255,255,0.12)",
                    zIndex: 10,
                }}>
                    <div style={{ padding: "10px 16px", borderBottom: "1px solid rgba(255,255,255,0.1)", font: "600 13px 'Figtree',sans-serif", color: "rgba(255,255,255,0.7)", flexShrink: 0, letterSpacing: "0.03em", textTransform: "uppercase" }}>
                        Chat
                    </div>
                    <div style={{ flex: 1, overflowY: "auto", padding: "10px 14px", display: "flex", flexDirection: "column", gap: 10 }}>
                        {messages.length === 0 && (
                            <div style={{ font: "400 13px 'Figtree',sans-serif", color: "rgba(255,255,255,0.3)", textAlign: "center", marginTop: 32 }}>No messages yet.</div>
                        )}
                        {messages.map((m) => (
                            <div key={m.id} style={{ display: "flex", flexDirection: "column", alignItems: m.fromLocal ? "flex-end" : "flex-start" }}>
                                <div style={{ maxWidth: "78%", padding: "9px 14px", borderRadius: m.fromLocal ? "16px 16px 4px 16px" : "16px 16px 16px 4px", background: m.fromLocal ? "#1b7d0e" : "rgba(255,255,255,0.14)", color: "#fff", font: "400 14px/1.45 'Figtree',sans-serif", wordBreak: "break-word" }}>
                                    {m.text}
                                </div>
                                <span style={{ font: "400 11px 'Figtree',sans-serif", color: "rgba(255,255,255,0.35)", marginTop: 3 }}>{m.time}</span>
                            </div>
                        ))}
                        <div ref={messagesEndRef} />
                    </div>
                    <div style={{ padding: "10px 14px 14px", borderTop: "1px solid rgba(255,255,255,0.1)", display: "flex", gap: 10, flexShrink: 0, alignItems: "center" }}>
                        <input
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                            placeholder="Message…"
                            style={{ flex: 1, border: "1px solid rgba(255,255,255,0.18)", borderRadius: 24, padding: "10px 16px", font: "14px 'Figtree',sans-serif", color: "#fff", outline: "none", background: "rgba(255,255,255,0.1)", minWidth: 0 }}
                        />
                        <button
                            onClick={sendMessage}
                            disabled={!draft.trim()}
                            style={{ width: 44, height: 44, borderRadius: "50%", background: draft.trim() ? "#1b7d0e" : "rgba(255,255,255,0.1)", color: "#fff", fontSize: 20, border: 0, cursor: draft.trim() ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
                        >
                            ↑
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

export function AudioCallFrame({ url, token, micOn = true, chatOpen = false, onUnreadMessage, remoteName = "Other person", localName = "You" }: {
    url: string; token: string; micOn?: boolean; chatOpen?: boolean;
    onUnreadMessage?: () => void; remoteName?: string; localName?: string;
}) {
    return (
        <DailyProvider url={url} token={token} dailyConfig={{ useDevicePreferenceCookies: true }}>
            <AudioCallContent micOn={micOn} chatOpen={chatOpen} onUnreadMessage={onUnreadMessage} remoteName={remoteName} localName={localName} />
        </DailyProvider>
    );
}

// ── Video call UI ─────────────────────────────────────────────────────────────

interface ChatMessage {
    id: string;
    text: string;
    fromLocal: boolean;
    time: string;
}

interface DailyCallFrameProps {
    url: string;
    token: string;
    micOn?: boolean;
    cameraOn?: boolean;
    screenShareOn?: boolean;
    onScreenShareStop?: () => void;
    chatOpen?: boolean;
    onUnreadMessage?: () => void;
    /** "contain" shows the whole remote picture (used when the video is expanded); "cover" fills the frame. */
    fit?: "cover" | "contain";
}

export function DailyCallFrame({ url, token, micOn = true, cameraOn = true, screenShareOn = false, onScreenShareStop, chatOpen, onUnreadMessage, fit = "cover" }: DailyCallFrameProps) {
    return (
        <DailyProvider
            url={url}
            token={token}
            dailyConfig={{
                useDevicePreferenceCookies: true,
            }}
        >
            <CallContent micOn={micOn} cameraOn={cameraOn} screenShareOn={screenShareOn} onScreenShareStop={onScreenShareStop} chatOpen={chatOpen ?? false} onUnreadMessage={onUnreadMessage} fit={fit} />
        </DailyProvider>
    );
}

function CallContent({ micOn, cameraOn, screenShareOn, onScreenShareStop, chatOpen, onUnreadMessage, fit }: {
    micOn: boolean;
    cameraOn: boolean;
    screenShareOn: boolean;
    onScreenShareStop: (() => void) | undefined;
    chatOpen: boolean;
    onUnreadMessage: (() => void) | undefined;
    fit: "cover" | "contain";
}) {
    const daily = useDaily();
    const localId = useLocalSessionId();
    const remoteIds = useParticipantIds({ filter: "remote" });
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [draft, setDraft] = useState("");
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const onUnreadRef = useRef(onUnreadMessage);
    const onScreenShareStopRef = useRef(onScreenShareStop);

    useEffect(() => { onUnreadRef.current = onUnreadMessage; }, [onUnreadMessage]);
    useEffect(() => { onScreenShareStopRef.current = onScreenShareStop; }, [onScreenShareStop]);

    useDailyEvent("left-meeting", () => {
        // The parent handles navigation.
    });

    // Browser-side stop (user clicks "Stop sharing" in OS/browser prompt).
    useDailyEvent("local-screen-share-stopped", () => {
        onScreenShareStopRef.current?.();
    });

    useEffect(() => {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        daily?.join({ startAudioOff: !micOn, startVideoOff: !cameraOn });
        return () => {
            void daily?.leave();
        };
        // micOn / cameraOn intentionally excluded: only used at join time.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [daily]);

    // Sync mic after joining.
    useEffect(() => {
        if (!localId || !daily) return;
        daily.setLocalAudio(micOn);
    }, [daily, localId, micOn]);

    // Sync camera after joining.
    useEffect(() => {
        if (!localId || !daily) return;
        daily.setLocalVideo(cameraOn);
    }, [daily, localId, cameraOn]);

    // Sync screen share: start when prop flips on, stop when it flips off.
    useEffect(() => {
        if (!localId || !daily) return;
        if (screenShareOn) {
            void daily.startScreenShare();
        } else {
            void daily.stopScreenShare();
        }
    }, [daily, localId, screenShareOn]);

    // Receive in-session messages from the other participant.
    useDailyEvent("app-message", (evt) => {
        const data = (evt as { data?: { text?: string } }).data;
        if (typeof data?.text === "string") {
            setMessages((prev) => [...prev, {
                id: `${Date.now()}-${Math.random()}`,
                text: data.text!,
                fromLocal: false,
                time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            }]);
            onUnreadRef.current?.();
        }
    });

    // Auto-scroll when chat opens or new message arrives.
    useEffect(() => {
        if (chatOpen) messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, chatOpen]);

    function sendMessage() {
        const text = draft.trim();
        if (!text || !daily) return;
        daily.sendAppMessage({ text }, "*");
        setMessages((prev) => [...prev, {
            id: `${Date.now()}-local`,
            text,
            fromLocal: true,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        }]);
        setDraft("");
    }

    return (
        <div className="relative h-full w-full bg-black">
            {/* DailyAudio renders an <audio> element for every remote participant */}
            <DailyAudio />

            {remoteIds.length > 0 ? (
                remoteIds.map((id) => (
                    <DailyVideo
                        key={id}
                        sessionId={id}
                        type="video"
                        automirror={false}
                        className={`h-full w-full ${fit === "contain" ? "object-contain" : "object-cover"}`}
                    />
                ))
            ) : (
                <div className="flex h-full items-center justify-center text-neutral-400">
                    Waiting for the other person to join…
                </div>
            )}

            {localId && (
                <div className="absolute bottom-4 right-4 h-32 w-24 overflow-hidden rounded-lg shadow-lg">
                    <DailyVideo
                        sessionId={localId}
                        type="video"
                        automirror
                        className="h-full w-full object-cover"
                    />
                </div>
            )}

            {/* In-session chat — bottom sheet */}
            {chatOpen && (
                <div style={{
                    position: "absolute", bottom: 0, left: 0, right: 0,
                    height: "52%", minHeight: 260, maxHeight: 420,
                    background: "rgba(10, 20, 36, 0.94)",
                    backdropFilter: "blur(16px)",
                    display: "flex", flexDirection: "column",
                    fontFamily: "'Figtree', system-ui, sans-serif",
                    borderTop: "1px solid rgba(255,255,255,0.12)",
                    zIndex: 10,
                }}>
                    {/* Header */}
                    <div style={{ padding: "10px 16px", borderBottom: "1px solid rgba(255,255,255,0.1)", font: "600 13px 'Figtree', sans-serif", color: "rgba(255,255,255,0.7)", flexShrink: 0, letterSpacing: "0.03em", textTransform: "uppercase" }}>
                        Chat
                    </div>
                    {/* Messages */}
                    <div style={{ flex: 1, overflowY: "auto", padding: "10px 14px", display: "flex", flexDirection: "column", gap: 10 }}>
                        {messages.length === 0 && (
                            <div style={{ font: "400 13px 'Figtree', sans-serif", color: "rgba(255,255,255,0.3)", textAlign: "center", marginTop: 32 }}>
                                No messages yet.
                            </div>
                        )}
                        {messages.map((m) => (
                            <div key={m.id} style={{ display: "flex", flexDirection: "column", alignItems: m.fromLocal ? "flex-end" : "flex-start" }}>
                                <div style={{
                                    maxWidth: "78%", padding: "9px 14px",
                                    borderRadius: m.fromLocal ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                                    background: m.fromLocal ? "#1b7d0e" : "rgba(255,255,255,0.14)",
                                    color: "#fff",
                                    font: "400 14px/1.45 'Figtree', sans-serif",
                                    wordBreak: "break-word",
                                }}>
                                    {m.text}
                                </div>
                                <span style={{ font: "400 11px 'Figtree', sans-serif", color: "rgba(255,255,255,0.35)", marginTop: 3 }}>{m.time}</span>
                            </div>
                        ))}
                        <div ref={messagesEndRef} />
                    </div>
                    {/* Input */}
                    <div style={{ padding: "10px 14px 14px", borderTop: "1px solid rgba(255,255,255,0.1)", display: "flex", gap: 10, flexShrink: 0, alignItems: "center" }}>
                        <input
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                            placeholder="Message…"
                            style={{ flex: 1, border: "1px solid rgba(255,255,255,0.18)", borderRadius: 24, padding: "10px 16px", font: "14px 'Figtree', sans-serif", color: "#fff", outline: "none", background: "rgba(255,255,255,0.1)", minWidth: 0 }}
                        />
                        <button
                            onClick={sendMessage}
                            disabled={!draft.trim()}
                            aria-label="Send"
                            style={{ width: 44, height: 44, borderRadius: "50%", background: draft.trim() ? "#1b7d0e" : "rgba(255,255,255,0.1)", color: "#fff", fontSize: 20, border: 0, cursor: draft.trim() ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "background 0.15s" }}
                        >
                            ↑
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
