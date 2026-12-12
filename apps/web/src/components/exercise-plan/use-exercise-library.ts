"use client";

import { useEffect, useState } from "react";
import type { LibExercise } from "./types";

/** Loads the exercise library once `enabled` turns true. */
export function useExerciseLibrary(enabled: boolean) {
    const [exercises, setExercises] = useState<LibExercise[]>([]);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);
    useEffect(() => {
        if (!enabled || loaded) return;
        let live = true;
        fetch("/api/proxy/programs/exercises")
            .then(r => (r.ok ? (r.json() as Promise<LibExercise[]>) : Promise.reject(new Error(`HTTP ${r.status}`))))
            .then(d => { if (live) { setExercises(d); setLoaded(true); } })
            .catch(() => { if (live) { setError("Could not load the exercise library."); setLoaded(true); } });
        return () => { live = false; };
    }, [enabled, loaded]);
    return { exercises, loaded, error };
}
