"use client";

import { type ButtonHTMLAttributes, type ReactNode, type SelectHTMLAttributes, useId } from "react";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { cn } from "../utils";

/** A 44px pill. Pass `pressed` for toggle pills; omit it for action pills. */
export function Pill({ pressed, small, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
    pressed?: boolean | undefined;
    small?: boolean | undefined;
}) {
    return (
        <button type="button" aria-pressed={pressed} className={cn("r-pill", small && "r-pill-sm", className)} {...rest}>
            {children}
        </button>
    );
}

/** A row of pills. `scroll` makes it one horizontal line with no scrollbar. */
export function PillRow({ scroll, label, className, children }: {
    scroll?: boolean | undefined;
    label?: string | undefined;
    className?: string | undefined;
    children: ReactNode;
}) {
    return (
        <div role="group" aria-label={label} className={cn(scroll ? "r-scroll-x" : "r-pill-row", className)}>
            {children}
        </div>
    );
}

/** Pick one or many values from a short list, shown as pills. */
export function PillGroup<T extends string>({ label, options, value, onChange, multiple, scroll, className }: {
    label: string;
    options: readonly { value: T; label: string; disabled?: boolean }[];
    value: T | T[];
    onChange: (v: T[] | T) => void;
    multiple?: boolean | undefined;
    scroll?: boolean | undefined;
    className?: string | undefined;
}) {
    const selected = Array.isArray(value) ? value : [value];
    return (
        <PillRow scroll={scroll} label={label} className={className}>
            {options.map(o => (
                <Pill key={o.value} pressed={selected.includes(o.value)} disabled={o.disabled}
                    onClick={() => {
                        if (!multiple) return onChange(o.value);
                        onChange(selected.includes(o.value) ? selected.filter(v => v !== o.value) : [...selected, o.value]);
                    }}>
                    {o.label}
                </Pill>
            ))}
        </PillRow>
    );
}

/** On/off switch with a visible text label beside it. */
export function Toggle({ checked, onChange, label, onText, offText, className, disabled }: {
    checked: boolean;
    onChange: (v: boolean) => void;
    /** Accessible name, e.g. "Monday working". */
    label: string;
    /** Visible text when on / off, e.g. "Working" / "Day off". */
    onText?: string | undefined;
    offText?: string | undefined;
    className?: string | undefined;
    disabled?: boolean | undefined;
}) {
    const text = checked ? onText : offText;
    return (
        <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
            className={cn("r-toggle", className)} onClick={() => onChange(!checked)}>
            {text && <span aria-hidden>{text}</span>}
            <span className="r-toggle-track" aria-hidden><span className="r-toggle-thumb" /></span>
        </button>
    );
}

/** Native select, 48px high and at least 120px wide, with a visible label. */
export function Select({ label, hideLabel, className, children, id, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & {
    label: string;
    hideLabel?: boolean | undefined;
}) {
    const auto = useId();
    const sid = id ?? auto;
    return (
        <div className={cn("r-select-wrap", className)}>
            <label htmlFor={sid} className={hideLabel ? "r-sr-only" : "r-label"}>{label}</label>
            <div style={{ position: "relative" }}>
                <select id={sid} className="r-select" {...rest}>{children}</select>
                <ChevronDown size={20} strokeWidth={2} aria-hidden />
            </div>
        </div>
    );
}

/** − value + with 44px buttons. */
export function Stepper({ label, value, min, max, step = 1, onChange, suffix }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number | undefined;
    onChange: (v: number) => void;
    suffix?: string | undefined;
}) {
    const id = useId();
    const clamp = (v: number) => Math.min(max, Math.max(min, Number.isFinite(v) ? Math.round(v) : min));
    const name = label.toLowerCase();
    return (
        <div className="r-stepper">
            <label htmlFor={id} className="r-label" style={{ marginBottom: 0 }}>{label}</label>
            <div className="r-stepper-row">
                <button type="button" className="r-stepper-btn" aria-label={`Decrease ${name}`} disabled={value <= min}
                    onClick={() => onChange(clamp(value - step))}><Minus size={20} strokeWidth={2} aria-hidden /></button>
                <input id={id} className="r-stepper-input" type="number" inputMode="numeric" value={value} min={min} max={max}
                    onChange={e => onChange(clamp(Number(e.target.value)))} aria-describedby={suffix ? `${id}-s` : undefined} />
                <button type="button" className="r-stepper-btn" aria-label={`Increase ${name}`} disabled={value >= max}
                    onClick={() => onChange(clamp(value + step))}><Plus size={20} strokeWidth={2} aria-hidden /></button>
                {suffix && <span id={`${id}-s`} className="r-label" style={{ margin: 0 }}>{suffix}</span>}
            </div>
        </div>
    );
}

export type StatusTone = "info" | "ok" | "warn" | "danger" | "neutral";

export function StatusChip({ tone = "info", children, className }: { tone?: StatusTone | undefined; children: ReactNode; className?: string }) {
    return (
        <span className={cn("r-chip", tone !== "info" && `r-chip-${tone}`, className)}>{children}</span>
    );
}
