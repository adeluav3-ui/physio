"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Re-renders the server page every `seconds` while it is on screen (and as soon
 * as the tab comes back), so new bookings, express sessions included, and Join
 * buttons appear without a manual reload.
 */
export default function AutoRefresh({ seconds = 20 }: { seconds?: number }) {
    const router = useRouter();
    useEffect(() => {
        const tick = () => { if (document.visibilityState === "visible") router.refresh(); };
        const timer = setInterval(tick, seconds * 1000);
        document.addEventListener("visibilitychange", tick);
        return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
    }, [router, seconds]);
    return null;
}
