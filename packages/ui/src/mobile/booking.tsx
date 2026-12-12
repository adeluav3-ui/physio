"use client";

import { type ReactNode } from "react";
import { MessageSquare, Phone, Video } from "lucide-react";
import { cn } from "../utils";

export type SessionMode = "VIDEO" | "AUDIO" | "CHAT";

/** The three session modes, always in this order. */
export const SESSION_MODES: readonly { value: SessionMode; label: string; long: string }[] = [
    { value: "VIDEO", label: "Video", long: "Video call" },
    { value: "AUDIO", label: "Audio", long: "Audio call" },
    { value: "CHAT", label: "Chat", long: "Chat" },
];

export function ModeIcon({ mode, size = 20 }: { mode: SessionMode; size?: number }) {
    const p = { size, strokeWidth: 2, "aria-hidden": true } as const;
    if (mode === "VIDEO") return <Video {...p} />;
    if (mode === "AUDIO") return <Phone {...p} />;
    return <MessageSquare {...p} />;
}

/** Radio cards for Video call, Audio call and Chat. */
export function ModePicker({ value, onChange, details, label = "Session type", disabled }: {
    value: SessionMode | null;
    onChange: (m: SessionMode) => void;
    /** Per-mode subtitle and price note, e.g. "1 of 10 free". */
    details?: Partial<Record<SessionMode, { sub?: ReactNode | undefined; right?: ReactNode }>> | undefined;
    label?: string | undefined;
    disabled?: SessionMode[] | undefined;
}) {
    return (
        <div role="radiogroup" aria-label={label} className="r-mode-list">
            {SESSION_MODES.map(m => {
                const on = value === m.value;
                const d = details?.[m.value];
                return (
                    <button key={m.value} type="button" role="radio" aria-checked={on} className="r-mode"
                        disabled={disabled?.includes(m.value)} onClick={() => onChange(m.value)}>
                        <span className="r-mode-icon"><ModeIcon mode={m.value} /></span>
                        <span style={{ minWidth: 0, flex: 1 }}>
                            <span className="r-mode-title" style={{ display: "block" }}>{m.long}</span>
                            {d?.sub && <span className="r-mode-sub" style={{ display: "block" }}>{d.sub}</span>}
                        </span>
                        {d?.right && <span style={{ font: "600 14px 'Figtree',sans-serif", whiteSpace: "nowrap" }}>{d.right}</span>}
                        <span className="r-mode-radio" aria-hidden />
                    </button>
                );
            })}
        </div>
    );
}

export type Slot = { key: string; label: string; taken?: boolean };

/** 3-up grid (4-up from 640px) of 44px time buttons. Taken slots are struck through. */
export function SlotGrid({ slots, value, onChange, label = "Available times", className }: {
    slots: Slot[];
    value: string | null;
    onChange: (key: string) => void;
    label?: string | undefined;
    className?: string | undefined;
}) {
    return (
        <div role="group" aria-label={label} className={cn("r-slot-grid", className)}>
            {slots.map(s => (
                <button key={s.key} type="button" className="r-slot" aria-pressed={value === s.key} disabled={s.taken}
                    aria-label={s.taken ? `${s.label}, taken` : s.label} onClick={() => onChange(s.key)}>
                    {s.label}
                </button>
            ))}
        </div>
    );
}

export type Day = { key: string; dow: string; num: string; disabled?: boolean; ariaLabel?: string };

/** Horizontal strip of days. Scrolls sideways; the page never does. */
export function DayStrip({ days, value, onChange, label = "Choose a day" }: {
    days: Day[];
    value: string | null;
    onChange: (key: string) => void;
    label?: string | undefined;
}) {
    return (
        <div role="group" aria-label={label} className="r-scroll-x" style={{ paddingBottom: 2 }}>
            {days.map(d => (
                <button key={d.key} type="button" className="r-day" aria-pressed={value === d.key} disabled={d.disabled}
                    aria-label={d.ariaLabel} onClick={() => onChange(d.key)}>
                    <span className="r-day-dow">{d.dow}</span>
                    <span className="r-day-num">{d.num}</span>
                </button>
            ))}
        </div>
    );
}

/** Small mode chip, e.g. on appointment rows and session headers. */
export function ModeChip({ mode, className }: { mode: SessionMode; className?: string }) {
    const m = SESSION_MODES.find(x => x.value === mode);
    return (
        <span className={cn("r-chip", className)}>
            <ModeIcon mode={mode} size={14} /> {m?.label ?? mode}
        </span>
    );
}
