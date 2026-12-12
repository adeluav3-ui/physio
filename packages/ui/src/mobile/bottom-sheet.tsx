"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { type ReactNode, useRef, useState } from "react";
import { X } from "lucide-react";
import { cn } from "../utils";

/**
 * Bottom sheet on phones, centred dialog from 1024px. Built on Radix Dialog,
 * so it traps focus, closes on Escape and on a tap outside, and restores focus.
 * Drag the handle (or swipe down from the top of the content) to close.
 */
export function BottomSheet({ open, onClose, title, description, children, footer, wide, closeLabel = "Close", className, headerExtra }: {
    open: boolean;
    onClose: () => void;
    title: string;
    description?: string | undefined;
    children: ReactNode;
    /** Actions pinned to the bottom of the sheet. */
    footer?: ReactNode | undefined;
    /** Wider dialog on desktop. */
    wide?: boolean | undefined;
    closeLabel?: string | undefined;
    className?: string | undefined;
    /** Extra content in the header row, before the close button. */
    headerExtra?: ReactNode | undefined;
}) {
    const [drag, setDrag] = useState(0);
    const start = useRef<number | null>(null);
    const bodyRef = useRef<HTMLDivElement>(null);

    const onDown = (y: number) => { start.current = y; };
    const onMove = (y: number) => {
        if (start.current === null) return;
        setDrag(Math.max(0, y - start.current));
    };
    const onUp = () => {
        if (start.current === null) return;
        const d = drag;
        start.current = null;
        setDrag(0);
        if (d > 90) onClose();
    };

    return (
        <Dialog.Root open={open} onOpenChange={o => { if (!o) onClose(); }}>
            <Dialog.Portal>
                <Dialog.Overlay className="r-sheet-backdrop" />
                <Dialog.Content
                    className={cn("r-sheet", wide && "r-sheet-wide", className)}
                    style={drag ? { transform: `translateY(${drag}px)`, transition: "none" } : undefined}
                    aria-describedby={description ? undefined : undefined}
                    onTouchStart={e => {
                        // Swipe down from the top of the content also closes.
                        if ((bodyRef.current?.scrollTop ?? 0) <= 0) onDown(e.touches[0]!.clientY);
                    }}
                    onTouchMove={e => onMove(e.touches[0]!.clientY)}
                    onTouchEnd={onUp}
                >
                    <div className="r-sheet-handle-zone" aria-hidden
                        onPointerDown={e => { (e.target as Element).setPointerCapture?.(e.pointerId); onDown(e.clientY); }}
                        onPointerMove={e => onMove(e.clientY)}
                        onPointerUp={onUp}
                        onPointerCancel={onUp}>
                        <div className="r-sheet-handle" />
                    </div>
                    <div className="r-sheet-head">
                        <div style={{ minWidth: 0 }}>
                            <Dialog.Title className="r-sheet-title">{title}</Dialog.Title>
                            {description
                                ? <Dialog.Description className="r-label" style={{ margin: "2px 0 0", fontWeight: 400 }}>{description}</Dialog.Description>
                                : <Dialog.Description className="r-sr-only">{title}</Dialog.Description>}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            {headerExtra}
                            <Dialog.Close className="btn btn2 r-btn-sm" aria-label={closeLabel === "Close" ? undefined : closeLabel}>
                                <X size={18} strokeWidth={2} aria-hidden /> {closeLabel}
                            </Dialog.Close>
                        </div>
                    </div>
                    <div ref={bodyRef} className="r-sheet-body">{children}</div>
                    {footer && <div className="r-sheet-foot">{footer}</div>}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
