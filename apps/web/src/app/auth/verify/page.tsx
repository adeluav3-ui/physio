"use client";

import { Suspense, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";

const IS_DEV = process.env.NODE_ENV !== "production";

function VerifyContent() {
    const router = useRouter();
    const params = useSearchParams();
    const email = params.get("email") ?? "";
    const next = params.get("next") ?? "/app";

    const [digits, setDigits] = useState(["", "", "", "", "", ""]);
    const [status, setStatus] = useState<"idle" | "working" | "success" | "error">("idle");
    const [error, setError] = useState<string | null>(null);
    const [resendState, setResendState] = useState<"idle" | "sending" | "sent">("idle");
    const inputs = useRef<(HTMLInputElement | null)[]>([]);

    function handleDigit(i: number, value: string) {
        const v = value.replace(/\D/g, "").slice(-1);
        const next = [...digits];
        next[i] = v;
        setDigits(next);
        if (v && i < 5) inputs.current[i + 1]?.focus();
    }

    function handleKeyDown(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
        if (e.key === "Backspace" && !digits[i] && i > 0) {
            inputs.current[i - 1]?.focus();
        }
    }

    function handlePaste(e: React.ClipboardEvent) {
        const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
        if (text.length === 6) {
            setDigits(text.split(""));
            inputs.current[5]?.focus();
        }
        e.preventDefault();
    }

    async function submit(otp: string) {
        setStatus("working");
        setError(null);
        try {
            const res = await fetch("/api/proxy/auth/verify-email", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, otp }),
            });
            if (!res.ok) {
                const b = await res.json().catch(() => ({}));
                throw new Error(b.message ?? "Verification failed");
            }
            setStatus("success");
        } catch (err) {
            setError((err as Error).message);
            setStatus("error");
        }
    }

    async function devBypass() {
        setStatus("working");
        setError(null);
        try {
            const res = await fetch("/api/proxy/auth/dev-verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email }),
            });
            if (!res.ok) {
                const b = await res.json().catch(() => ({}));
                throw new Error(b.message ?? "Dev verify failed");
            }
            setStatus("success");
        } catch (err) {
            setError((err as Error).message);
            setStatus("error");
        }
    }

    async function resendCode() {
        setResendState("sending");
        try {
            await fetch("/api/proxy/auth/resend-verification", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email }),
            });
        } finally {
            setResendState("sent");
        }
    }

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        const otp = digits.join("");
        if (otp.length !== 6) return;
        void submit(otp);
    }

    if (status === "success") {
        return (
            <>
                <h1 style={{ font: "700 28px 'Figtree',sans-serif" }}>Email address confirmed</h1>
                <p className="muted" style={{ font: "400 15px/1.5 'Figtree',sans-serif", marginTop: "10px" }}>
                    Log in to continue.
                </p>
                <p className="muted" style={{ font: "400 14px/1.5 'Figtree',sans-serif", marginTop: "8px" }}>
                    Applying as a professional? Confirming your email is not an approval. Our team reviews your licence and
                    credentials separately, and we will email you once you are approved.
                </p>
                <button
                    type="button"
                    className="btn"
                    style={{ width: "100%", marginTop: "20px" }}
                    onClick={() => router.push(`/auth/login?next=${encodeURIComponent(next)}`)}
                >
                    Go to log in
                </button>
            </>
        );
    }

    const otp = digits.join("");
    const isWorking = status === "working";

    return (
        <>
            <h1 style={{ font: "700 26px 'Figtree',sans-serif" }}>Check your email</h1>
            <p className="muted" style={{ font: "400 15px/1.5 'Figtree',sans-serif", marginTop: "8px" }}>
                We sent a 6-digit code to <strong>{email || "your email"}</strong>.
            </p>

            <form onSubmit={handleSubmit} style={{ marginTop: "24px" }}>
                <div style={{ display: "flex", gap: "10px", justifyContent: "center" }} onPaste={handlePaste}>
                    {digits.map((d, i) => (
                        <input
                            key={i}
                            ref={el => { inputs.current[i] = el; }}
                            type="text"
                            inputMode="numeric"
                            maxLength={2}
                            value={d}
                            onChange={e => handleDigit(i, e.target.value)}
                            onKeyDown={e => handleKeyDown(i, e)}
                            disabled={isWorking}
                            style={{
                                width: "48px", height: "56px", textAlign: "center",
                                font: "700 24px 'Figtree',sans-serif", border: "2px solid #cdd8e3",
                                borderRadius: "10px", background: "#fff", color: "#022449",
                                outline: "none", transition: "border-color 0.15s",
                            }}
                            onFocus={e => { e.currentTarget.style.borderColor = "#0f6b4a"; }}
                            onBlur={e => { e.currentTarget.style.borderColor = "#cdd8e3"; }}
                        />
                    ))}
                </div>

                {error && (
                    <p style={{ color: "#8f1d1d", font: "400 14px 'Figtree',sans-serif", margin: "12px 0 0", textAlign: "center" }}>
                        {error}
                    </p>
                )}

                <button
                    type="submit"
                    className="btn"
                    disabled={otp.length !== 6 || isWorking}
                    style={{ width: "100%", marginTop: "20px", opacity: (otp.length !== 6 || isWorking) ? 0.6 : 1 }}
                >
                    {isWorking ? "Verifying…" : "Verify account"}
                </button>
            </form>

            {IS_DEV && (
                <button
                    type="button"
                    className="btn btn2"
                    onClick={devBypass}
                    disabled={isWorking}
                    style={{ width: "100%", marginTop: "12px" }}
                >
                    Bypass verification (dev)
                </button>
            )}

            <div style={{ marginTop: "20px", textAlign: "center" }}>
                {resendState === "sent" ? (
                    <p className="muted" style={{ font: "400 13px 'Figtree',sans-serif", color: "#0f6b4a" }}>
                        New code sent — check your inbox.
                    </p>
                ) : (
                    <p className="muted" style={{ font: "400 13px 'Figtree',sans-serif" }}>
                        Didn&apos;t receive it?{" "}
                        <button
                            type="button"
                            onClick={resendCode}
                            disabled={resendState === "sending"}
                            style={{ background: "none", border: "none", color: "#076889", cursor: "pointer", font: "400 13px 'Figtree',sans-serif", padding: 0, textDecoration: "underline" }}
                        >
                            {resendState === "sending" ? "Sending…" : "Resend code"}
                        </button>
                    </p>
                )}
            </div>

            <p className="muted" style={{ font: "400 13px 'Figtree',sans-serif", textAlign: "center", marginTop: "8px" }}>
                Wrong email?{" "}
                <Link href="/auth/signup" style={{ color: "#076889" }}>Start over</Link>
            </p>
        </>
    );
}

export default function VerifyPage() {
    return (
        <div style={{ width: "100%", fontFamily: "'Figtree',system-ui,sans-serif", color: "#022449", background: "#f4f8fb", minHeight: "100dvh" }}>
            <div className="brand-strip" />
            <div style={{ padding: "32px 24px", display: "flex", alignItems: "center", justifyContent: "center", minHeight: "calc(100dvh - 5px)" }}>
            <div style={{ width: "100%", maxWidth: "440px" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/logo-horizontal-web.png" alt="Rehab360" style={{ height: "52px", width: "auto", display: "block", marginBottom: "24px" }} />
                <div className="card" style={{ textAlign: "center" }}>
                    <Suspense fallback={<p className="muted" style={{ font: "400 15px 'Figtree',sans-serif" }}>Loading…</p>}>
                        <VerifyContent />
                    </Suspense>
                </div>
            </div>
            </div>
        </div>
    );
}
