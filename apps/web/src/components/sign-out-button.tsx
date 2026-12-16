"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SIGNED_OUT_PATH } from "@/lib/app-mode";

export function SignOutButton({
    style,
    className,
    children,
}: {
    style?: React.CSSProperties;
    className?: string;
    children?: React.ReactNode;
}) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);

    async function signOut() {
        setLoading(true);
        await fetch("/api/session", { method: "DELETE" }).catch(() => {});
        // Back to the log-in page, never the landing page (the installed app must not show it).
        router.replace(SIGNED_OUT_PATH);
        router.refresh();
    }

    return (
        <button
            type="button"
            onClick={signOut}
            disabled={loading}
            className={className}
            style={style}
        >
            {loading ? "Signing out…" : (children ?? "Sign out")}
        </button>
    );
}
