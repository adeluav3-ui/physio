"use client";

import { ExerciseRow } from "@physio/ui";
import { doseLine, type PlanDraftItem } from "./types";

/** Plan rows: tap to edit, Preview on the right. */
export function PlanList({ items, onEdit, onPreview, empty = "No exercises added yet." }: {
    items: PlanDraftItem[];
    onEdit: (item: PlanDraftItem) => void;
    onPreview: (item: PlanDraftItem) => void;
    empty?: string;
}) {
    if (items.length === 0) {
        return <p className="muted" style={{ font: "400 15px 'Figtree',sans-serif", margin: 0, padding: "8px 0", textAlign: "center" }}>{empty}</p>;
    }
    return (
        <div>
            {items.map(i => (
                <ExerciseRow key={i.itemId ?? i.exerciseId} name={i.name} meta={doseLine(i, true)}
                    onOpen={() => onEdit(i)} openLabel={`Edit ${i.name}`}
                    actions={<>
                        <button type="button" className="btn btn2 r-btn-sm" onClick={() => onPreview(i)} aria-label={`Preview ${i.name}`}>Preview</button>
                        <button type="button" className="btn btn2 r-btn-sm r-desktop-only" onClick={() => onEdit(i)} aria-label={`Edit ${i.name}`}>Edit</button>
                    </>} />
            ))}
        </div>
    );
}
