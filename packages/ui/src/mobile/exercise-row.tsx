"use client";

import { type ReactNode } from "react";
import { Play } from "lucide-react";

/**
 * One exercise in a list: thumbnail, name, meta line, and actions on the right.
 * Tapping the main area calls onOpen (edit or preview, depending on the list).
 */
export function ExerciseRow({ name, meta, thumb, onOpen, openLabel, actions }: {
    name: string;
    meta?: ReactNode | undefined;
    thumb?: ReactNode | undefined;
    onOpen?: () => void | undefined;
    /** Accessible label for the tap target, e.g. "Edit Glute bridge". */
    openLabel?: string | undefined;
    actions?: ReactNode | undefined;
}) {
    const body = (
        <>
            <div className="r-ex-name">{name}</div>
            {meta && <div className="r-ex-meta">{meta}</div>}
        </>
    );
    return (
        <div className="r-ex-row">
            <div className="r-ex-thumb" aria-hidden>{thumb ?? <Play size={20} strokeWidth={2} />}</div>
            {onOpen ? (
                <button type="button" className="r-ex-main" onClick={onOpen} aria-label={openLabel}>{body}</button>
            ) : (
                <div className="r-ex-main" style={{ cursor: "default" }}>{body}</div>
            )}
            {actions && <div style={{ display: "flex", gap: 8, flex: "none" }}>{actions}</div>}
        </div>
    );
}
