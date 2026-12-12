"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { ExerciseRow, Pill, PillRow } from "@physio/ui";
import { HasVideoBadge } from "@/components/exercise-media";
import { difficultyLabel, type LibExercise } from "./types";

/**
 * Search, body-region chips and the exercise list. Every row has Preview, and
 * tapping the row opens the preview too: the professional always sees an
 * exercise before sending or adding it.
 */
export function ExerciseLibrary({ exercises, loaded, error, onPreview, inPlanIds, initialRegion = "", maxDifficulty, searchLabel = "Search exercises", autoFocus, emptyText = "No exercises match." }: {
    exercises: LibExercise[];
    loaded: boolean;
    error?: string | null | undefined;
    onPreview: (ex: LibExercise) => void;
    inPlanIds?: Set<string> | undefined;
    initialRegion?: string | undefined;
    /** "Try an easier version": only show exercises below this difficulty. */
    maxDifficulty?: number | undefined;
    searchLabel?: string | undefined;
    autoFocus?: boolean | undefined;
    /** Shown when the library itself has nothing to list. */
    emptyText?: string | undefined;
}) {
    const [q, setQ] = useState("");
    const [region, setRegion] = useState(initialRegion);
    const regions = useMemo(() => Array.from(new Set(exercises.map(e => e.region))).sort(), [exercises]);
    const list = useMemo(() => {
        const s = q.trim().toLowerCase();
        return exercises
            .filter(e => (maxDifficulty === undefined || e.difficulty < maxDifficulty))
            .filter(e => !region || e.region === region)
            .filter(e => !s || [e.name, e.region, e.joint, e.purpose, e.cues].some(v => v?.toLowerCase().includes(s)))
            .sort((a, b) => (maxDifficulty !== undefined ? a.difficulty - b.difficulty : 0));
    }, [exercises, q, region, maxDifficulty]);

    return (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12, minWidth: 0 }}>
            <label style={{ position: "relative", display: "block" }}>
                <span className="r-sr-only">{searchLabel}</span>
                <Search size={20} strokeWidth={2} aria-hidden style={{ position: "absolute", left: 12, top: 14, color: "#4f6478" }} />
                <input className="r-input" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={searchLabel}
                    autoFocus={autoFocus} style={{ paddingLeft: 42 }} />
            </label>
            <PillRow scroll label="Body region">
                <Pill small pressed={!region} onClick={() => setRegion("")}>All</Pill>
                {regions.map(r => <Pill key={r} small pressed={region === r} onClick={() => setRegion(region === r ? "" : r)}>{r}</Pill>)}
            </PillRow>
            {maxDifficulty !== undefined && (
                <p className="r-label" style={{ margin: 0, fontWeight: 500 }}>Showing easier exercises{region ? ` for ${region}` : ""}.</p>
            )}
            <div>
                {!loaded && <p className="muted" style={{ font: "400 15px 'Figtree',sans-serif", padding: "12px 0" }}>Loading exercises…</p>}
                {error && <p role="alert" style={{ font: "500 15px 'Figtree',sans-serif", color: "#8f1d1d" }}>{error}</p>}
                {loaded && !error && list.length === 0 && <p className="muted" style={{ font: "400 15px 'Figtree',sans-serif", padding: "12px 0" }}>{exercises.length === 0 ? emptyText : "No exercises match."}</p>}
                {list.slice(0, 120).map(ex => (
                    <ExerciseRow key={ex.id} name={ex.name}
                        meta={<>{ex.region} · {difficultyLabel(ex.difficulty)}{inPlanIds?.has(ex.id) ? " · In plan" : ""} <HasVideoBadge videoUrl={ex.videoUrl} /></>}
                        onOpen={() => onPreview(ex)} openLabel={`Preview ${ex.name}`}
                        actions={<button type="button" className="btn btn2 r-btn-sm" onClick={() => onPreview(ex)} aria-label={`Preview ${ex.name}`}>Preview</button>} />
                ))}
                {list.length > 120 && <p className="muted" style={{ font: "400 13px 'Figtree',sans-serif", padding: "8px 0" }}>Showing 120 of {list.length}. Search to narrow the list.</p>}
            </div>
        </div>
    );
}
