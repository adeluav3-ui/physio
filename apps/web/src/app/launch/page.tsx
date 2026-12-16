"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { homeFor } from "@/lib/app-mode";

const VISITED_KEY = "r360_launched_before";
const SPLASH_TIMEOUT_MS = 5000;

export default function LaunchPage() {
    const router = useRouter();
    const redirected = useRef(false);

    async function redirect() {
        if (redirected.current) return;
        redirected.current = true;

        const isFirstTime = !localStorage.getItem(VISITED_KEY);
        localStorage.setItem(VISITED_KEY, "1");

        try {
            const res = await fetch("/api/proxy/auth/me", { credentials: "include" });
            if (res.ok) {
                const user = await res.json() as { role: string };
                router.replace(homeFor(user.role));
                return;
            }
        } catch { /* no session */ }

        router.replace(isFirstTime ? "/auth/signup" : "/auth/login");
    }

    useEffect(() => {
        // ?skip=1: sent here from a page the app shouldn't show; go straight on, no splash.
        if (new URLSearchParams(window.location.search).has("skip")) {
            void redirect();
            return;
        }
        const timer = setTimeout(redirect, SPLASH_TIMEOUT_MS);
        return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div style={{
            position: "fixed",
            inset: 0,
            background: "#000",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
        }}>
            <video
                src="/splash.mp4"
                autoPlay
                muted
                playsInline
                onEnded={redirect}
                style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                }}
            />
        </div>
    );
}
