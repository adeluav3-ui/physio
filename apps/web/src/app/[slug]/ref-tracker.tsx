"use client";

import { useEffect } from "react";

/** Records the visit and sets the 30-day attribution cookie (once per visitor). */
export function RefTracker({ slug }: { slug: string }) {
    useEffect(() => {
        void fetch("/api/ref", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug }) }).catch(() => {});
    }, [slug]);
    return null;
}
