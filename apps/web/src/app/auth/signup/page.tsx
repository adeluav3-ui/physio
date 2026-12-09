"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signUpSchema, DISCIPLINE_LABELS } from "@physio/shared";

const IC_EYE = (show: boolean) => show ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
    </svg>
);

const IC_PATIENT = (size: number) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>
    </svg>
);
const IC_PRO = (size: number) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 3v6a6 6 0 0 0 12 0V3"/><path d="M12 15v2a4 4 0 0 0 8 0v-3"/><circle cx="20" cy="12" r="2"/>
    </svg>
);

type Discipline = keyof typeof DISCIPLINE_LABELS;
type Role = "patient" | "pro";
const DISCIPLINES = Object.entries(DISCIPLINE_LABELS) as [Discipline, string][];


export default function SignupPage() {
    const router = useRouter();

    // Pre-warm the Render API so the first submit hits a live container.
    useEffect(() => { fetch("/api/keep-alive").catch(() => {}); }, []);

    // Step 1 asks who they are; step 2 is the details form. `?as=patient|pro` skips step 1.
    const [role, setRoleState] = useState<Role | null>(null);
    const [ready, setReady] = useState(false);
    const [nextAfter, setNextAfter] = useState<string | null>(null);

    useEffect(() => {
        const read = () => {
            const q = new URLSearchParams(window.location.search);
            const as = q.get("as");
            setRoleState(as === "patient" || as === "pro" ? as : null);
            const next = q.get("next");
            // Only follow internal patient-app paths, never an external URL.
            setNextAfter(next && /^\/app(\/|$)/.test(next) ? next : null);
            setReady(true);
        };
        read();
        window.addEventListener("popstate", read);
        return () => window.removeEventListener("popstate", read);
    }, []);

    function chooseRole(r: Role | null) {
        const q = new URLSearchParams(window.location.search);
        if (r) q.set("as", r); else q.delete("as");
        const qs = q.toString();
        // Push a history entry so the phone's back button returns to the question.
        window.history.pushState(null, "", `/auth/signup${qs ? `?${qs}` : ""}`);
        setRoleState(r);
        setError(null);
        window.scrollTo(0, 0);
    }
    const [discipline, setDiscipline] = useState<Discipline>("PHYSIOTHERAPY");
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPass, setShowPass] = useState(false);
    const [agreed, setAgreed] = useState(false);
    const [agreedHealth, setAgreedHealth] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    async function onSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError(null);
        if (role === "pro" && !discipline) { setError("Please select your discipline."); return; }
        if (!agreed) { setError("Please accept the Terms of Use and Privacy Policy."); return; }
        if (role === "patient" && !agreedHealth) { setError("Please give consent for health data processing to continue."); return; }
        const parsed = signUpSchema.safeParse({ email, password, name });
        if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Invalid input"); return; }
        setLoading(true);
        try {
            const res = await fetch("/api/proxy/auth/signup", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...parsed.data, isPro: role === "pro" }),
            });
            if (!res.ok) {
                const body = await res.json().catch(() => ({}));
                throw new Error(body.message ?? "Signup failed");
            }
            const nextPath = role === "pro"
                ? `/pro/onboarding/apply?discipline=${discipline}`
                : nextAfter ?? "/app";
            router.push(`/auth/verify?email=${encodeURIComponent(email)}&next=${encodeURIComponent(nextPath)}`);
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div style={{ width: "100%", fontFamily: "'Figtree',system-ui,sans-serif", color: "#022449", background: "#f4f8fb", minHeight: "100dvh" }}>
            <div className="brand-strip" />
            <div style={{ padding: "32px 24px" }}>
            <div style={{ maxWidth: "520px", margin: "0 auto" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/logo-horizontal-web.png" alt="Rehab360" style={{ height: "52px", width: "auto", display: "block", marginBottom: "24px" }} />
                {!ready ? (
                    <div className="card" style={{ minHeight: "320px" }} aria-busy="true" />
                ) : role === null ? (
                    <RoleChooser onChoose={chooseRole} />
                ) : (
                <div className="card">
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", padding: "10px 12px", borderRadius: "10px", background: "#eef6ec", border: "1px solid #cfe7c9", marginBottom: "18px" }}>
                        <span aria-hidden="true" style={{ display: "inline-flex", width: "30px", height: "30px", borderRadius: "50%", background: "#1b7d0e", color: "#fff", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            {role === "pro" ? IC_PRO(16) : IC_PATIENT(16)}
                        </span>
                        <span style={{ flex: 1, minWidth: "160px", font: "500 14px 'Figtree',sans-serif" }}>
                            Signing up as <strong>{role === "pro" ? "a specialist" : "someone who needs care"}</strong>
                        </span>
                        <button type="button" onClick={() => chooseRole(null)}
                            style={{ background: "none", border: "none", padding: "4px 0", cursor: "pointer", color: "#076889", font: "600 14px 'Figtree',sans-serif", textDecoration: "underline" }}>
                            Change
                        </button>
                    </div>
                    <h1 style={{ font: "700 28px 'Figtree',sans-serif" }}>{role === "pro" ? "Create your specialist account" : "Create your account"}</h1>
                    <p className="muted" style={{ font: "400 15px/1.5 'Figtree',sans-serif", marginTop: "6px" }}>
                        {role === "pro"
                            ? "Next you will add your licence and practice details. We verify them before you go live."
                            : "We send appointment reminders and messages to your email."}
                    </p>

                    {/* Discipline selector — only for professionals */}
                    {role === "pro" && (
                        <div style={{ marginTop: "18px" }}>
                            <label style={{ display: "block", font: "600 13px 'Figtree',sans-serif", marginBottom: "10px" }}>
                                Select your discipline
                            </label>
                            <div className="id-type-pills">
                                {DISCIPLINES.map(([key, label]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => setDiscipline(key)}
                                        className={`id-type-pill${discipline === key ? " on" : ""}`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <form onSubmit={onSubmit} style={{ display: "grid", gap: "14px", marginTop: "20px" }}>
                        <div><label className="flabel" htmlFor="s-name">Full name</label><input className="in" id="s-name" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" required /></div>
                        <div><label className="flabel" htmlFor="s-email">Email</label><input className="in" id="s-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></div>
                        <div>
                            <label className="flabel" htmlFor="s-pass">Password</label>
                            <div style={{ position: "relative" }}>
                                <input className="in" id="s-pass" type={showPass ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="Choose a password" required style={{ paddingRight: "44px" }} />
                                <button type="button" onClick={() => setShowPass(v => !v)} aria-label={showPass ? "Hide password" : "Show password"}
                                    style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#4f6478", display: "flex", alignItems: "center", padding: 0 }}>
                                    {IC_EYE(showPass)}
                                </button>
                            </div>
                        </div>
                        {/* Checkbox 1 — required for everyone */}
                        <label style={{ display: "flex", gap: "10px", alignItems: "flex-start", font: "400 14px/1.5 'Figtree',sans-serif", margin: 0, cursor: "pointer" }}>
                            <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} style={{ width: "20px", height: "20px", margin: 0, flexShrink: 0, marginTop: "1px" }} />
                            <span>
                                I am 18 or older. I accept the{" "}
                                <Link href="/legal/terms" target="_blank" rel="noopener" style={{ color: "#076889" }}>Terms of Use</Link>
                                {" "}and the{" "}
                                <Link href="/legal/privacy" target="_blank" rel="noopener" style={{ color: "#076889" }}>Privacy Policy</Link>
                                {role === "pro" && (
                                    <>
                                        {", including the "}
                                        <Link href="/legal/pilot-agreement" target="_blank" rel="noopener" style={{ color: "#076889" }}>Founding Specialist Pilot Agreement</Link>
                                    </>
                                )}
                                .
                            </span>
                        </label>
                        {/* Checkbox 2 — health data consent, patients only */}
                        {role === "patient" && (
                            <label style={{ display: "flex", gap: "10px", alignItems: "flex-start", font: "400 14px/1.5 'Figtree',sans-serif", margin: 0, cursor: "pointer" }}>
                                <input type="checkbox" checked={agreedHealth} onChange={e => setAgreedHealth(e.target.checked)} style={{ width: "20px", height: "20px", margin: 0, flexShrink: 0, marginTop: "1px" }} />
                                <span>
                                    I agree to receive care by chat, audio or video, and to Rehab360 and my specialist storing the health information I give, so they can provide my care. I can withdraw this at any time by contacting Rehab360 through the website.
                                </span>
                            </label>
                        )}
                        {error && <p style={{ color: "#8f1d1d", font: "400 14px 'Figtree',sans-serif", margin: 0 }}>{error}</p>}
                        <button type="submit" className="btn" disabled={loading} style={{ width: "100%", opacity: loading ? 0.7 : 1 }}>
                            {loading ? "Creating…" : "Create account"}
                        </button>
                        <p className="muted" style={{ font: "400 14px 'Figtree',sans-serif", textAlign: "center", margin: 0 }}>
                            Already have an account? <Link href="/auth/login">Log in</Link>
                        </p>
                    </form>
                </div>
                )}
            </div>
            </div>
        </div>
    );
}

function RoleChooser({ onChoose }: { onChoose: (r: Role) => void }) {
    const options: { role: Role; title: string; desc: string; points: string[]; icon: React.ReactNode }[] = [
        {
            role: "patient",
            title: "I need a specialist",
            desc: "For yourself or someone you care for.",
            points: ["Get checked and matched to the right specialist", "Book sessions by video, audio or chat", "Follow your exercise plan at home"],
            icon: IC_PATIENT(26),
        },
        {
            role: "pro",
            title: "I am a specialist",
            desc: "Physiotherapists, occupational and speech therapists, prosthetists and orthotists.",
            points: ["Apply with your licence; we verify it", "See patients online and get paid", "Join as a Founding Specialist during the pilot"],
            icon: IC_PRO(26),
        },
    ];
    return (
        <div className="card">
            <h1 style={{ font: "700 28px 'Figtree',sans-serif" }}>Welcome to Rehab360</h1>
            <p className="muted" style={{ font: "400 16px/1.5 'Figtree',sans-serif", marginTop: "6px" }}>First, tell us which of these describes you.</p>
            <div role="group" aria-label="Choose your account type" style={{ display: "grid", gap: "14px", marginTop: "22px" }}>
                {options.map(o => (
                    <button key={o.role} type="button" onClick={() => onChoose(o.role)} className="signup-role-option">
                        <span aria-hidden="true" className="signup-role-icon">{o.icon}</span>
                        <span style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ display: "block", font: "700 19px 'Figtree',sans-serif", color: "#022449" }}>{o.title}</span>
                            <span style={{ display: "block", font: "400 14px/1.45 'Figtree',sans-serif", color: "#4f6478", marginTop: "3px" }}>{o.desc}</span>
                            <span style={{ display: "grid", gap: "4px", marginTop: "10px" }}>
                                {o.points.map(pt => (
                                    <span key={pt} style={{ display: "flex", gap: "8px", font: "400 14px/1.4 'Figtree',sans-serif", color: "#1f3b57" }}>
                                        <span aria-hidden="true" style={{ color: "#1b7d0e", fontWeight: 700 }}>✓</span>{pt}
                                    </span>
                                ))}
                            </span>
                        </span>
                        <span aria-hidden="true" className="signup-role-arrow">→</span>
                    </button>
                ))}
            </div>
            <p className="muted" style={{ font: "400 14px 'Figtree',sans-serif", textAlign: "center", margin: "20px 0 0" }}>
                Already have an account? <Link href="/auth/login">Log in</Link>
            </p>
        </div>
    );
}
