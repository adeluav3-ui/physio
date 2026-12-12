"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { DISCIPLINE_LABELS, ID_TYPE_LABELS, type IdType } from "@physio/shared";
import { StickyActionBar } from "@physio/ui";
import { ChevronLeft, ExternalLink } from "lucide-react";

type Profile = {
    userId: string;
    discipline: string;
    licenceNo: string;
    licensingBody: string | null;
    licenceDocUrl: string | null;
    certificateUrl: string | null;
    idType: string | null;
    ninNumber: string | null;
    ninDocUrl: string | null;
    photoUrl: string | null;
    yearsOfExperience: number | null;
    currentlyPracticing: boolean | null;
    practiceName: string | null;
    practiceLocation: string | null;
    bio: string;
    specialties: string[];
    serviceArea: string;
    sessionTypes: string[];
    createdAt: string;
    user: { name: string; email: string };
};

/** Credential document: images show at most 220px tall; tap to open full size. */
function DocLink({ url, label }: { url: string | null; label: string }) {
    if (!url) return <span style={{ color: "#4f6478", font: "400 15px 'Figtree',sans-serif" }}>Not uploaded</span>;
    const isImage = /\.(jpg|jpeg|png|webp)(\?|$)/i.test(url);
    return (
        <a href={url} target="_blank" rel="noopener noreferrer" className="aq-doc">
            {isImage
                ? <img src={url} alt={`${label}, opens full size`} />
                : <span className="aq-doc-file">Open {label} <ExternalLink size={16} strokeWidth={2} aria-hidden /></span>}
            {isImage && <span className="aq-doc-hint">Tap to open full size</span>}
        </a>
    );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <div style={{ marginTop: "24px" }}>
            <div style={{ font: "700 13px 'Figtree',sans-serif", color: "#1b7d0e", textTransform: "uppercase", letterSpacing: "0.06em", borderBottom: "1px solid #d9e3ec", paddingBottom: "6px", marginBottom: "14px" }}>
                {title}
            </div>
            {children}
        </div>
    );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
    return (
        <div className="aq-field">
            <div className="aq-field-k">{label}</div>
            <div className="aq-field-v">{value || <span style={{ color: "#4f6478" }}>—</span>}</div>
        </div>
    );
}

function waitedFor(iso: string) {
    const h = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000));
    return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

export default function AdminPhysioReviewPage() {
    const router = useRouter();
    const params = useParams<{ id: string }>();
    const [profile, setProfile] = useState<Profile | null>(null);
    const [fetching, setFetching] = useState(true);
    const [fetchErr, setFetchErr] = useState<string | null>(null);
    const [note, setNote] = useState("");
    const [mrtbChecked, setMrtbChecked] = useState(false);
    const [deciding, setDeciding] = useState(false);
    const [decisionErr, setDecisionErr] = useState<string | null>(null);

    useEffect(() => {
        fetch(`/api/proxy/physios/admin/pending/${params.id}`)
            .then(r => r.ok ? r.json() : r.json().then((b: { message?: string }) => { throw new Error(b.message ?? "Failed to load profile"); }))
            .then(setProfile)
            .catch((e: Error) => setFetchErr(e.message))
            .finally(() => setFetching(false));
    }, [params.id]);

    async function decide(decision: "VERIFIED" | "REJECTED") {
        if (decision === "VERIFIED" && !mrtbChecked) {
            setDecisionErr("Please confirm you have checked the MRTB register before approving.");
            return;
        }
        setDeciding(true); setDecisionErr(null);
        try {
            const res = await fetch("/api/proxy/physios/admin/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    userId: params.id,
                    decision,
                    reason: note || undefined,
                    mrtbChecked: decision === "VERIFIED" ? mrtbChecked : undefined,
                }),
            });
            if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error(b.message ?? "Action failed"); }
            router.push("/admin/physios");
        } catch (err) { setDecisionErr((err as Error).message); }
        finally { setDeciding(false); }
    }

    if (fetching) {
        return (
            <>
                <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
                    <button type="button" className="btn btn2" style={{ minHeight: 44, fontSize: "15px" }} onClick={() => router.push("/admin/physios")}>← Back</button>
                    <h1 style={{ font: "700 26px 'Figtree',sans-serif", margin: 0 }}>Review professional</h1>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "flex-start" }}>
                    <div className="card" style={{ flex: "2 1 480px" }}>
                        {[240, 180, 120, 200, 160].map((w, i) => (
                            <div key={i} className="skel" style={{ height: "16px", width: `${w}px`, borderRadius: "6px", marginBottom: "16px" }} />
                        ))}
                    </div>
                </div>
            </>
        );
    }

    if (fetchErr || !profile) {
        return (
            <>
                <button type="button" className="btn btn2" style={{ minHeight: 44, fontSize: "15px", marginBottom: "20px" }} onClick={() => router.push("/admin/physios")}>← Back</button>
                <div className="card" style={{ color: "#8f1d1d", font: "400 14px 'Figtree',sans-serif" }}>
                    {fetchErr ?? "Application not found or already reviewed."}
                </div>
            </>
        );
    }

    const idTypeLabel = profile.idType ? (ID_TYPE_LABELS[profile.idType as IdType] ?? profile.idType) : "Government ID";

    return (
        <>
            <div className="aq-head">
                <button type="button" className="aq-back" aria-label="Back to the queue" onClick={() => router.push("/admin/physios")}>
                    <ChevronLeft size={20} strokeWidth={2} aria-hidden />
                </button>
                <div style={{ minWidth: 0 }}>
                    <h1 className="aq-title">{profile.user.name}</h1>
                    <div className="aq-muted">Waiting {waitedFor(profile.createdAt)} · Review professional</div>
                </div>
            </div>

            <div className="aq-detail">

                {/* ── Left: full profile details ── */}
                <div className="card" style={{ minWidth: 0 }}>
                    {/* Profile header */}
                    <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
                        {profile.photoUrl ? (
                            <img src={profile.photoUrl} alt="Profile" style={{ width: "72px", height: "72px", borderRadius: "50%", objectFit: "cover", border: "2px solid #d9e3ec", flexShrink: 0 }} />
                        ) : (
                            <div style={{ width: "72px", height: "72px", borderRadius: "50%", background: "#d9e3ec", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", font: "700 24px 'Figtree',sans-serif", color: "#4f6478" }}>
                                {profile.user.name.charAt(0).toUpperCase()}
                            </div>
                        )}
                        <div>
                            <div style={{ font: "700 20px 'Figtree',sans-serif" }}>{profile.user.name}</div>
                            <div style={{ font: "500 14px 'Figtree',sans-serif", color: "#4f6478", marginTop: "2px" }}>
                                {DISCIPLINE_LABELS[profile.discipline as keyof typeof DISCIPLINE_LABELS] ?? profile.discipline}
                            </div>
                            <div style={{ font: "400 13px 'Figtree',sans-serif", color: "#4f6478" }}>{profile.user.email}</div>
                        </div>
                        <span className="chip warn" style={{ marginLeft: "auto", flexShrink: 0 }}>Pending</span>
                    </div>

                    <Section title="Credentials">
                        <Field label="MRTB registration number" value={profile.licenceNo} />
                        {profile.licensingBody && <Field label="MRTB body" value={profile.licensingBody} />}
                        <div style={{ marginBottom: "14px" }}>
                            <div style={{ font: "600 14px 'Figtree',sans-serif", color: "#4f6478", marginBottom: "6px" }}>MRTB document</div>
                            <DocLink url={profile.licenceDocUrl} label="MRTB document" />
                        </div>
                        <div style={{ marginBottom: "14px" }}>
                            <div style={{ font: "600 14px 'Figtree',sans-serif", color: "#4f6478", marginBottom: "6px" }}>University / training certificate</div>
                            <DocLink url={profile.certificateUrl} label="certificate" />
                        </div>
                    </Section>

                    <Section title="Experience & current practice">
                        <Field label="Years of experience" value={profile.yearsOfExperience != null ? String(profile.yearsOfExperience) : null} />
                        <Field label="Currently practising" value={profile.currentlyPracticing == null ? null : profile.currentlyPracticing ? "Yes" : "No"} />
                        {profile.currentlyPracticing && <Field label="Where" value={profile.practiceName} />}
                        {profile.currentlyPracticing && <Field label="City / state" value={profile.practiceLocation} />}
                    </Section>

                    <Section title={idTypeLabel}>
                        <Field label={`${idTypeLabel} number`} value={profile.ninNumber} />
                        <div style={{ marginBottom: "14px" }}>
                            <div style={{ font: "600 14px 'Figtree',sans-serif", color: "#4f6478", marginBottom: "6px" }}>{idTypeLabel} document</div>
                            <DocLink url={profile.ninDocUrl} label="ID document" />
                        </div>
                    </Section>

                    <Section title="Profile">
                        <Field label="Service area" value={profile.serviceArea} />
                        <Field label="Specialties" value={profile.specialties.join(", ")} />
                        <div style={{ marginBottom: "12px" }}>
                            <div style={{ font: "600 14px 'Figtree',sans-serif", color: "#4f6478", marginBottom: "3px" }}>Bio</div>
                            <div style={{ font: "400 14px/1.6 'Figtree',sans-serif", color: "#022449" }}>{profile.bio || <span style={{ color: "#b4c4d3" }}>—</span>}</div>
                        </div>
                        <Field label="Submitted" value={new Date(profile.createdAt).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" })} />
                    </Section>
                </div>

                {/* ── Right: decision panel ── */}
                <div className="card aq-decision">
                    <h2 style={{ font: "700 18px 'Figtree',sans-serif", margin: 0 }}>Decision</h2>
                    <p className="muted" style={{ font: "400 13px/1.5 'Figtree',sans-serif", marginTop: "8px" }}>
                        Confirm the MRTB number before approving. This action is recorded in the audit log.
                    </p>

                    {/* MRTB check — required before approval */}
                    <label className="aq-check">
                        <input
                            type="checkbox"
                            checked={mrtbChecked}
                            onChange={e => setMrtbChecked(e.target.checked)}
                        />
                        <span style={{ font: "500 15px/1.5 'Figtree',sans-serif" }}>
                            I have checked the MRTB register and confirmed this MRTB number is valid and active.
                        </span>
                    </label>

                    <div style={{ marginTop: "18px" }}>
                        <label htmlFor="aq-note" style={{ display: "block", font: "600 14px 'Figtree',sans-serif", marginBottom: "6px" }}>
                            Note <span style={{ font: "400 13px 'Figtree',sans-serif", color: "#4f6478" }}>(sent to professional if rejected)</span>
                        </label>
                        <textarea
                            id="aq-note"
                            className="in"
                            placeholder="Optional reason or feedback"
                            value={note}
                            onChange={e => setNote(e.target.value)}
                            style={{ minHeight: "90px", padding: "10px 12px", resize: "vertical" }}
                        />
                    </div>
                    {decisionErr && (
                        <div style={{ color: "#8f1d1d", font: "400 13px 'Figtree',sans-serif", marginTop: "10px" }}>{decisionErr}</div>
                    )}
                    <div className="only-desktop" style={{ display: "grid", gap: "10px", marginTop: "16px" }}>
                        <button type="button" className="btn" style={{ width: "100%", marginBottom: 10 }} disabled={deciding} onClick={() => decide("VERIFIED")}>
                            {deciding ? "Processing…" : "Approve & verify"}
                        </button>
                        <button type="button" className="btn btn3" style={{ width: "100%" }} disabled={deciding} onClick={() => decide("REJECTED")}>
                            {deciding ? "Processing…" : "Reject application"}
                        </button>
                    </div>
                </div>
            </div>

            {/* Phones: sticky Approve / Reject */}
            <StickyActionBar className="aq-sticky">
                <button type="button" className="btn" style={{ minHeight: 48 }} disabled={deciding} onClick={() => decide("VERIFIED")}>
                    {deciding ? "Processing…" : "Approve"}
                </button>
                <button type="button" className="btn btn3" style={{ minHeight: 48 }} disabled={deciding} onClick={() => decide("REJECTED")}>
                    {deciding ? "Processing…" : "Reject"}
                </button>
            </StickyActionBar>
        </>
    );
}
