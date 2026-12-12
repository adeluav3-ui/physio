"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import { Eye, Play } from "lucide-react";
import { frequencyLabel } from "@physio/shared";
import { ExerciseAnimation } from "./exercise-preview";
import { doseLine, type LibExercise, type PlanDraftItem } from "./types";

/**
 * Exactly what the patient will receive, full screen, with a banner making
 * clear nothing is sent. `onConfirm` (e.g. "Looks good, send plan") is optional.
 */
export function PatientViewSheet({ open, onClose, items, exercises, fromName, onConfirm, confirmLabel = "Looks good, send plan", confirming }: {
    open: boolean;
    onClose: () => void;
    items: PlanDraftItem[];
    exercises: Map<string, LibExercise>;
    fromName?: string | undefined;
    onConfirm?: (() => void) | undefined;
    confirmLabel?: string | undefined;
    confirming?: boolean | undefined;
}) {
    const [expanded, setExpanded] = useState<string | null>(null);
    const openId = expanded ?? items[0]?.exerciseId ?? null;
    return (
        <Dialog.Root open={open} onOpenChange={o => { if (!o) onClose(); }}>
            <Dialog.Portal>
                <Dialog.Overlay className="r-sheet-backdrop" />
                <Dialog.Content className="pv-screen" aria-describedby={undefined}>
                    <div className="pv-banner">
                        <Eye size={20} strokeWidth={2} aria-hidden />
                        <span style={{ flex: 1 }}>Previewing as patient · nothing sent</span>
                        <Dialog.Close className="btn btn2 r-btn-sm">Exit</Dialog.Close>
                    </div>
                    <div className="pv-body">
                        <Dialog.Title style={{ font: "700 22px 'Figtree',sans-serif", margin: 0 }}>Your exercises</Dialog.Title>
                        <p className="muted" style={{ font: "400 15px 'Figtree',sans-serif", margin: "4px 0 16px" }}>
                            {fromName ? `From ${fromName} · ` : ""}{items.length} exercise{items.length === 1 ? "" : "s"}
                        </p>
                        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
                            {items.map(i => {
                                const ex = exercises.get(i.exerciseId);
                                const isOpen = openId === i.exerciseId;
                                return (
                                    <div key={i.exerciseId} className="r-card" style={{ padding: 14 }}>
                                        {isOpen && ex && <div style={{ marginBottom: 12 }}><ExerciseAnimation ex={ex} /></div>}
                                        <button type="button" onClick={() => setExpanded(i.exerciseId)} aria-expanded={isOpen}
                                            style={{ display: "flex", gap: 12, alignItems: "center", width: "100%", background: "none", border: 0, padding: 0, textAlign: "left", cursor: "pointer", color: "inherit", minHeight: 44 }}>
                                            {!isOpen && <span className="r-ex-thumb" style={{ width: 44, height: 44 }} aria-hidden><Play size={20} strokeWidth={2} /></span>}
                                            <span style={{ minWidth: 0 }}>
                                                <span style={{ display: "block", font: "700 17px 'Figtree',sans-serif" }}>{i.name}</span>
                                                <span className="muted" style={{ display: "block", font: "400 15px 'Figtree',sans-serif", marginTop: 2 }}>
                                                    {doseLine(i)}{i.frequency ? ` · ${frequencyLabel(i.frequency)}` : ""}
                                                </span>
                                            </span>
                                        </button>
                                        {isOpen && i.notes && <p style={{ font: "400 15px 'Figtree',sans-serif", margin: "8px 0 0" }}>{i.notes}</p>}
                                        {isOpen && (
                                            <div className="btn btn2 r-btn-block" aria-disabled="true" style={{ marginTop: 12, pointerEvents: "none", opacity: .8 }}>
                                                Mark as done
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    {onConfirm && (
                        <div className="r-sheet-foot">
                            <button type="button" className="btn" onClick={onConfirm} disabled={confirming}>{confirming ? "Sending…" : confirmLabel}</button>
                        </div>
                    )}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
