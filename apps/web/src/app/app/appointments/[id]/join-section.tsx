"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@physio/ui";

const AFTER_END_GRACE_MS = 90 * 60 * 1000;

function isEnded(endsAt: string) {
    return Date.now() > new Date(endsAt).getTime() + AFTER_END_GRACE_MS;
}

const MODE_LABELS: Record<string, string> = {
    VIDEO: "Join video session",
    AUDIO: "Join audio session",
    CHAT: "Open chat session",
    HOME: "Join session",
};

export function JoinSection({
    appointmentId,
    endsAt,
    mode,
    status,
}: {
    appointmentId: string;
    startsAt: string;
    endsAt: string;
    mode: string;
    status: string;
}) {
    const router = useRouter();
    const [ended, setEnded] = useState(() => isEnded(endsAt));

    useEffect(() => {
        if (ended) return;
        const msUntilEnd = new Date(endsAt).getTime() + AFTER_END_GRACE_MS - Date.now();
        if (msUntilEnd <= 0) { setEnded(true); return; }
        const t = setTimeout(() => { setEnded(true); router.refresh(); }, msUntilEnd);
        return () => clearTimeout(t);
    }, [ended, endsAt, router]);

    if (status !== "CONFIRMED" && status !== "IN_PROGRESS") return null;
    if (ended) return null;

    const label = MODE_LABELS[mode] ?? "Join session";

    return (
        <Link
            href={`/app/session/${appointmentId}`}
            style={{
                display: "block", padding: "14px 20px", borderRadius: 10,
                background: "#076889", color: "#fff",
                fontFamily: "'Figtree',sans-serif", fontWeight: 600, fontSize: 15,
                textAlign: "center", textDecoration: "none",
            }}
        >
            {label}
        </Link>
    );
}

export function JoinSectionPro({
    appointmentId,
    endsAt,
    mode,
    status,
}: {
    appointmentId: string;
    endsAt: string;
    mode: string;
    status: string;
}) {
    const router = useRouter();
    const [ended, setEnded] = useState(() => isEnded(endsAt));

    useEffect(() => {
        if (ended) return;
        const msUntilEnd = new Date(endsAt).getTime() + AFTER_END_GRACE_MS - Date.now();
        if (msUntilEnd <= 0) { setEnded(true); return; }
        const t = setTimeout(() => { setEnded(true); router.refresh(); }, msUntilEnd);
        return () => clearTimeout(t);
    }, [ended, endsAt, router]);

    if (status !== "CONFIRMED" && status !== "IN_PROGRESS") return null;
    if (ended) return null;

    const label = MODE_LABELS[mode] ?? "Start session";

    return (
        <Link
            href={`/pro/session/${appointmentId}`}
            style={{
                display: "block", padding: "14px 20px", borderRadius: 10,
                background: "#076889", color: "#fff",
                fontFamily: "'Figtree',sans-serif", fontWeight: 600, fontSize: 15,
                textAlign: "center", textDecoration: "none",
            }}
        >
            {label}
        </Link>
    );
}
