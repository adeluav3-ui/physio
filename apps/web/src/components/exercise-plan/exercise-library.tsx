"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { ExerciseRow, Pill, PillRow } from "@physio/ui";
import { HasVideoBadge } from "@/components/exercise-media";
import { difficultyLabel, type LibExercise } from "./types";

/** Rows drawn at first; more are added as the list scrolls (phones stay smooth during a video call). */
const PAGE = 30;

/** One library row. Memoised: it only re-renders when its own exercise or "In plan" changes. */
const LibraryRow = memo(function LibraryRow({ ex, inPlan, onPreview }: { ex: LibExercise; inPlan: boolean; onPreview: (ex: LibExercise) => void }) {
    return (
        <ExerciseRow name={ex.name}
            meta={<>{ex.region} · {difficultyLabel(ex.difficulty)}{inPlan ? " · In plan" : ""} <HasVideoBadge videoUrl={ex.videoUrl} /></>}
            onOpen={() => onPreview(ex)} openLabel={`Preview ${ex.name}`}
            actions={<button type="button" className="btn btn2 r-btn-sm" onClick={() => onPreview(ex)} aria-label={`Preview ${ex.name}`}>Preview</button>} />
    );
});

/**
 * Search, body-region chips and the exercise list. Every row has Preview, and
 * tapping the row opens the preview too: the professional always sees an
 * exercise before sending or adding it.
 *
 * Built to stay light on phones (often during a video call): the component is
 * memoised, search uses text prepared once, and rows are drawn in pages of 30
 * as the list scrolls rather than all at once.
 */
export const ExerciseLibrary = memo(function ExerciseLibrary({ exercises, loaded, error, onPreview, inPlanIds, initialRegion = "", maxDifficulty, searchLabel = "Search exercises", autoFocus, emptyText = "No exercises match." }: {
    exercises: LibExercise[];
    loaded: boolean;
    error?: string | null | undefined;
    /** Keep this stable (useCallback) so the list does not re-render with its parent. */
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
    const [limit, setLimit] = useState(PAGE);
    const query = q.trim().toLowerCase();
    const regions = useMemo(() => Array.from(new Set(exercises.map(e => e.region))).sort(), [exercises]);
    // Lower-cased search text per exercise, built once rather than on every keystroke.
    const haystack = useMemo(() => new Map(exercises.map(e => [e.id, [e.name, e.region, e.joint, e.purpose, e.cues].filter(Boolean).join(" ").toLowerCase()])), [exercises]);
    const list = useMemo(() => exercises
        .filter(e => (maxDifficulty === undefined || e.difficulty < maxDifficulty))
        .filter(e => !region || e.region === region)
        .filter(e => !query || (haystack.get(e.id) ?? "").includes(query))
        .sort((a, b) => (maxDifficulty !== undefined ? a.difficulty - b.difficulty : 0)),
    [exercises, haystack, query, region, maxDifficulty]);

    // New search or region: start again from the first page.
    useEffect(() => { setLimit(PAGE); }, [query, region]);

    // Draw the next page when the end of the list scrolls into view.
    const sentinel = useRef<HTMLDivElement>(null);
    const more = list.length > limit;
    useEffect(() => {
        const el = sentinel.current;
        if (!more || !el || typeof IntersectionObserver === "undefined") return;
        const io = new IntersectionObserver(entries => {
            if (entries.some(e => e.isIntersecting)) setLimit(l => l + PAGE);
        }, { rootMargin: "400px 0px" });
        io.observe(el);
        return () => io.disconnect();
    }, [more, limit]);

    return (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12, minWidth: 0 }}>
            <label style={{ position: "relative", display: "block" }}>
                <span className="r-sr-only">{searchLabel}</span>
                <Search size={20} strokeWidth={2} aria-hidden style={{ position: "absolute", left: 12, top: 14, color: "#4f6478" }} />
                <input className="r-input" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={searchLabel}
                    autoFocus={autoFocus} style={{ paddingLeft: 42 }} enterKeyHint="search" />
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
                {list.slice(0, limit).map(ex => (
                    <LibraryRow key={ex.id} ex={ex} inPlan={!!inPlanIds?.has(ex.id)} onPreview={onPreview} />
                ))}
                {more && (
                    <div ref={sentinel} style={{ padding: "8px 0" }}>
                        <button type="button" className="btn btn2" style={{ width: "100%" }} onClick={() => setLimit(l => l + PAGE)}>
                            Show more ({list.length - limit} left)
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
});
