"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Opens (or creates) the message thread with a patient and goes to it. */
export default function MessagePatientButton({ patientId, label = "Message" }: { patientId: string; label?: string }) {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);

    async function open() {
        setBusy(true);
        setFailed(false);
        try {
            const r = await fetch("/api/proxy/threads", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ recipientId: patientId }),
            });
            if (!r.ok) throw new Error();
            const thread = await r.json() as { id: string };
            router.push(`/pro/messages/${thread.id}`);
        } catch {
            setFailed(true);
            setBusy(false);
        }
    }

    return (
        <button type="button" className="btn btn2" onClick={open} disabled={busy}
            style={{ minHeight: 40, padding: "0 14px", flexShrink: 0 }}>
            {busy ? "Opening…" : failed ? "Try again" : label}
        </button>
    );
}
