"use client";

import { useEffect, useRef, useState } from "react";
import type { AnimExercise } from "@physio/exercise-animation/engine/sampler.js";
import type { Stage, Bounds } from "@physio/exercise-animation/engine/stage.js";
import type { SolvedPose } from "@physio/exercise-animation/engine/skeleton.js";

export type ViewName = "front" | "side" | "angled";

export interface ExerciseViewerProps {
    csvId: string;
    side?: "left" | "right";
    /** Initial camera view. Defaults to the exercise's own defaultView. */
    initialView?: ViewName;
    className?: string;
    /** Admin-edited pose override — replaces the poses.json entry when set. */
    poseOverride?: unknown;
}

type PointFn = (seg: SolvedPose["seg"], name: string) => [number, number, number];

function computeBounds(
    ex: AnimExercise,
    solve: (pose: unknown, pins: unknown) => SolvedPose,
    pointFn: PointFn,
): Bounds {
    const lo: [number, number, number] = [Infinity, Infinity, Infinity];
    const hi: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < 24; i++) {
        const s = ex.sample((i / 24) * ex.duration);
        const solved = solve(s.pose, s.pins);
        const names = ex.fit;
        // Use pointFn so that landmark names like "crown"/"chin" (which are not in
        // solved.seg directly but are resolved via the LANDMARKS table) work correctly.
        const pts = names
            ? names.map((n) => { try { return pointFn(solved.seg, n); } catch { return null; } }).filter(Boolean) as [number, number, number][]
            : Object.values(solved.seg).map((v) => v.p);
        for (const p of pts) {
            for (let a = 0; a < 3; a++) {
                lo[a] = Math.min(lo[a]!, (p as number[])[a]!);
                hi[a] = Math.max(hi[a]!, (p as number[])[a]!);
            }
        }
    }
    const centre: [number, number, number] = [
        (lo[0] + hi[0]) / 2,
        (lo[1] + hi[1]) / 2,
        (lo[2] + hi[2]) / 2,
    ];
    const radius =
        Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 +
        (ex.fit ? (ex.margin ?? 0.14) : 0.2);
    return { centre, radius };
}


/** True when the exercise's pose data marks it as bare feet (`"feet": "bare"`). */
function isBareFeet(poses: unknown, id: string): boolean {
    const ex = (poses as { exercises?: Record<string, { feet?: string }> } | null)?.exercises?.[id];
    return ex?.feet === "bare";
}

export default function ExerciseViewer({
    csvId,
    side = "left",
    initialView,
    className,
    poseOverride,
}: ExerciseViewerProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const stageRef = useRef<Stage | null>(null);
    const exRef = useRef<AnimExercise | null>(null);
    const animRef = useRef<number>(0);
    const buildExRef = useRef<((poses: unknown, id: string, side: string) => AnimExercise | null) | null>(null);
    const solveRef = useRef<((pose: unknown, pins: unknown) => SolvedPose) | null>(null);
    const pointRef = useRef<PointFn | null>(null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [phase, setPhase] = useState("");
    const [currentView, setCurrentView] = useState<ViewName>("angled");
    const [inView, setInView] = useState(false);

    // Track viewport visibility — only initialize WebGL when the element is on screen.
    // This prevents exhausting the browser's WebGL context limit (~16 max) when
    // many cards are rendered simultaneously.
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;
        const io = new IntersectionObserver(
            ([entry]) => setInView(!!entry?.isIntersecting),
            { rootMargin: "120px", threshold: 0 },
        );
        io.observe(container);
        return () => io.disconnect();
    }, []);

    // Main init/teardown — keyed on visibility + exercise identity.
    // When the card scrolls off-screen the cleanup cancels the WebGL context;
    // when it re-enters, a fresh context is created (poses.json is served from
    // the browser cache so the reload is instant).
    useEffect(() => {
        if (!inView) return; // defer until visible
        if (!canvasRef.current || !containerRef.current) return;

        const canvas = canvasRef.current;
        const container = containerRef.current;
        let mounted = true;

        async function init() {
            try {
                const [THREE, { buildExercise }, { solve, point }, { createStage, LIGHT_COLOURS }] =
                    await Promise.all([
                        import("three"),
                        import("@physio/exercise-animation/engine/sampler.js"),
                        import("@physio/exercise-animation/engine/skeleton.js"),
                        import("@physio/exercise-animation/engine/stage.js"),
                    ]);

                buildExRef.current = buildExercise;
                solveRef.current = solve;
                pointRef.current = point;

                let poses: unknown;
                if (poseOverride) {
                    poses = { schema: "rehab360-poses/1", exercises: { [csvId]: poseOverride } };
                } else {
                    const res = await fetch("/exercise-data/poses.json");
                    if (!res.ok) throw new Error("Failed to load exercise data");
                    poses = await res.json();
                }

                if (!mounted) return;

                let ex = buildExercise(poses, csvId, side);
                if (!ex) ex = buildExercise(poses, csvId, "both");
                if (!ex) {
                    setError("No animation available for this exercise yet.");
                    setLoading(false);
                    return;
                }

                // Trainers by default; bare feet where the exercise data asks for it (ankle and foot exercises).
                const stage = createStage(THREE, canvas, { colours: LIGHT_COLOURS, shoes: !isBareFeet(poses, csvId) });
                stageRef.current = stage;
                exRef.current = ex;

                const bounds = computeBounds(ex, solve, point);
                stage.setExercise(ex, bounds);

                const view = (initialView ?? ex.defaultView) as ViewName;
                stage.setView(view, false);
                setCurrentView(view);

                const ro = new ResizeObserver(() => stage.resize());
                ro.observe(container);
                stage.resize();

                setLoading(false);

                let elapsed = 0;
                let last = performance.now();

                function loop() {
                    if (!mounted) return;
                    animRef.current = requestAnimationFrame(loop);
                    const now = performance.now();
                    elapsed += (now - last) / 1000;
                    last = now;

                    const curEx = exRef.current;
                    if (!curEx || !stageRef.current) return;
                    const s = curEx.sample(elapsed);
                    const solved: SolvedPose = { ...solve(s.pose, s.pins), time: s.t };
                    stageRef.current.update(solved);
                    setPhase(s.phase);
                }
                animRef.current = requestAnimationFrame(loop);
            } catch (e) {
                if (mounted) {
                    setError((e as Error).message);
                    setLoading(false);
                }
            }
        }

        setLoading(true);
        setError(null);
        setPhase("");
        init();

        return () => {
            mounted = false;
            cancelAnimationFrame(animRef.current);
            stageRef.current = null;
            exRef.current = null;
        };
    }, [csvId, side, initialView, inView]);

    // Swap exercise data live when poseOverride changes (stage persists — no flicker)
    useEffect(() => {
        if (!poseOverride || !buildExRef.current || !solveRef.current || !pointRef.current || !stageRef.current) return;
        const synthetic = { schema: "rehab360-poses/1", exercises: { [csvId]: poseOverride } };
        let ex = buildExRef.current(synthetic, csvId, side ?? "left");
        if (!ex) ex = buildExRef.current(synthetic, csvId, "both");
        if (!ex) return;
        exRef.current = ex;
        stageRef.current.setShoes(!isBareFeet(synthetic, csvId));
        const bounds = computeBounds(ex, solveRef.current, pointRef.current);
        stageRef.current.setExercise(ex, bounds);
        const view = (initialView ?? ex.defaultView) as ViewName;
        stageRef.current.setView(view, false);
        setCurrentView(view);
    }, [poseOverride, csvId, side, initialView]);

    function handleViewChange(e: React.MouseEvent, v: ViewName) {
        e.stopPropagation(); // don't bubble up to any card-level click handler
        setCurrentView(v);
        stageRef.current?.setView(v);
    }

    return (
        <div
            ref={containerRef}
            className={className}
            style={{
                position: "relative",
                width: "100%",
                aspectRatio: "4 / 3",
                background: "#dfe8f0",
                borderRadius: "12px",
                overflow: "hidden",
            }}
        >
            <canvas
                ref={canvasRef}
                style={{ width: "100%", height: "100%", display: "block" }}
            />

            {loading && (
                <div style={overlay}>
                    <span style={{ font: "400 13px 'Figtree',sans-serif", color: "#4f6478" }}>
                        Loading animation…
                    </span>
                </div>
            )}

            {error && (
                <div style={{ ...overlay, background: "#f8f9fa" }}>
                    <span style={{ font: "400 13px 'Figtree',sans-serif", color: "#4f6478", textAlign: "center", padding: "0 16px" }}>
                        {error}
                    </span>
                </div>
            )}

            {!loading && !error && (
                <>
                    {phase && (
                        <div
                            style={{
                                position: "absolute",
                                bottom: "44px",
                                left: 0,
                                right: 0,
                                textAlign: "center",
                                font: "500 11px 'Figtree',sans-serif",
                                color: "#022449",
                                pointerEvents: "none",
                                letterSpacing: "0.02em",
                            }}
                        >
                            {phase}
                        </div>
                    )}

                    <div
                        style={{
                            position: "absolute",
                            bottom: "0",
                            left: "50%",
                            transform: "translateX(-50%)",
                            display: "flex",
                            gap: "0",
                            alignItems: "center",
                        }}
                    >
                        {(["front", "side", "angled"] as const).map((v) => (
                            <button
                                key={v}
                                type="button"
                                onClick={(e) => handleViewChange(e, v)}
                                aria-label={`${v.charAt(0).toUpperCase() + v.slice(1)} view`}
                                aria-pressed={currentView === v}
                                style={{
                                    // 44px tall hit area; the dot is drawn inside.
                                    width: "32px", height: "44px", minHeight: 44, border: "none", background: "none",
                                    padding: 0, cursor: "pointer", flexShrink: 0,
                                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                                }}
                            >
                                <span aria-hidden="true" style={{
                                    width: currentView === v ? "10px" : "7px",
                                    height: currentView === v ? "10px" : "7px",
                                    borderRadius: "50%",
                                    background: currentView === v ? "#1b7d0e" : "rgba(255,255,255,0.7)",
                                    boxShadow: "0 0 0 1px rgba(2,36,73,0.25)",
                                    transition: "width 0.15s, height 0.15s",
                                }} />
                            </button>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}

const overlay: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#dfe8f0",
};
