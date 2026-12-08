"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { DISCIPLINE_LABELS, ID_TYPE_LABELS, type IdType } from "@physio/shared";

type PhysioProfile = {
    userId: string;
    discipline: string;
    licenceNo: string;
    licensingBody: string | null;
    licenceStatus: string;
    specialties: string[];
    bio: string;
    rateKobo: number;
    serviceArea: string;
    verifiedAt: string | null;
    rejectedAt: string | null;
    rejectionReason: string | null;
    languages: string[];
    photoUrl: string | null;
    sessionTypes: string[];
    sessionMinutes: number;
    bufferMinutes: number;
    acceptingPatients: boolean;
    pilotParticipant: boolean;
    mrtbCheckedAt: string | null;
    licenceDocUrl: string | null;
    certificateUrl: string | null;
    idType: string | null;
    ninNumber: string | null;
    ninDocUrl: string | null;
    yearsOfExperience: number | null;
    currentlyPracticing: boolean | null;
    practiceName: string | null;
    practiceLocation: string | null;
    createdAt: string;
    updatedAt: string;
};

type UserDetail = {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    role: string;
    status: string;
    createdAt: string;
    updatedAt: string;
    emailVerifiedAt: string | null;
    appointmentCount: number;
    physioProfile: PhysioProfile | null;
};

const LICENCE_CHIP: Record<string, string> = {
    VERIFIED: "chip ok",
    UNVERIFIED: "chip warn",
    REJECTED: "chip err",
    EXPIRED: "chip err",
};

const LICENCE_LABEL: Record<string, string> = {
    VERIFIED: "Verified",
    UNVERIFIED: "Pending review",
    REJECTED: "Rejected",
    EXPIRED: "Expired",
};

const STATUS_CHIP: Record<string, string> = {
    ACTIVE: "chip ok",
    PENDING: "chip warn",
    SUSPENDED: "chip err",
};

function fmtDate(d: string | null, long = false) {
    if (!d) return null;
    return new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: long ? "long" : "short", year: "numeric" });
}

function cap(s: string) {
    return s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");
}

function isImage(url: string) {
    return /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(url);
}

function isPdf(url: string) {
    return /\.pdf(\?|$)/i.test(url);
}

function DocCard({ url, label }: { url: string | null; label: string }) {
    return (
        <div style={{ border: "1px solid #d9e3ec", borderRadius: "12px", padding: "12px", background: "#fff", display: "flex", flexDirection: "column", gap: "10px", minWidth: 0 }}>
            <div style={{ font: "600 13px 'Figtree',sans-serif", color: "#022449" }}>{label}</div>
            {!url ? (
                <div style={{ height: "140px", borderRadius: "10px", background: "#eef3f8", border: "1px dashed #b4c4d3", display: "flex", alignItems: "center", justifyContent: "center", font: "500 13px 'Figtree',sans-serif", color: "#4f6478" }}>
                    Not uploaded
                </div>
            ) : isImage(url) ? (
                <a href={url} target="_blank" rel="noopener noreferrer" style={{ display: "block" }}>
                    <img src={url} alt={label} style={{ width: "100%", height: "180px", objectFit: "contain", borderRadius: "10px", background: "#f4f8fb", border: "1px solid #eef3f8", display: "block" }} />
                </a>
            ) : isPdf(url) ? (
                <iframe src={url} title={label} style={{ width: "100%", height: "220px", border: "1px solid #eef3f8", borderRadius: "10px", background: "#f4f8fb" }} />
            ) : (
                <div style={{ height: "140px", borderRadius: "10px", background: "#f4f8fb", border: "1px solid #eef3f8", display: "flex", alignItems: "center", justifyContent: "center", font: "500 13px 'Figtree',sans-serif", color: "#4f6478" }}>
                    Document file
                </div>
            )}
            {url && (
                <a href={url} target="_blank" rel="noopener noreferrer"
                    style={{ display: "inline-flex", alignItems: "center", gap: "4px", color: "#1b7d0e", font: "600 13px 'Figtree',sans-serif", textDecoration: "none" }}>
                    Open in new tab
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                </a>
            )}
        </div>
    );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <div className="card" style={{ marginTop: "20px" }}>
            <div style={{ font: "700 13px 'Figtree',sans-serif", color: "#1b7d0e", textTransform: "uppercase", letterSpacing: "0.06em", borderBottom: "1px solid #d9e3ec", paddingBottom: "8px", marginBottom: "16px" }}>
                {title}
            </div>
            {children}
        </div>
    );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
    const empty = value === null || value === undefined || value === "";
    return (
        <div style={{ minWidth: 0 }}>
            <div style={{ font: "500 12px 'Figtree',sans-serif", color: "#4f6478", marginBottom: "3px" }}>{label}</div>
            <div style={{ font: "500 15px 'Figtree',sans-serif", color: "#022449", overflowWrap: "anywhere" }}>
                {empty ? <span style={{ color: "#b4c4d3" }}>—</span> : value}
            </div>
        </div>
    );
}

function Grid({ children }: { children: React.ReactNode }) {
    return (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: "16px" }}>
            {children}
        </div>
    );
}

export default function AdminUserDetailPage() {
    const router = useRouter();
    const params = useParams<{ id: string }>();
    const [user, setUser] = useState<UserDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetch(`/api/proxy/admin/users/${params.id}`)
            .then(r => r.ok ? r.json() : r.json().catch(() => ({})).then((b: { message?: string }) => { throw new Error(b.message ?? "Failed to load user"); }))
            .then(setUser)
            .catch((e: Error) => setError(e.message))
            .finally(() => setLoading(false));
    }, [params.id]);

    const back = (
        <button type="button" className="btn btn2" style={{ minHeight: "34px", fontSize: "13px" }} onClick={() => router.push("/admin/users")}>← Back</button>
    );

    if (loading) {
        return (
            <>
                <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
                    {back}
                    <h1 style={{ font: "700 26px 'Figtree',sans-serif", margin: 0 }}>User details</h1>
                </div>
                <div className="card">
                    {[240, 180, 120, 200, 160].map((w, i) => (
                        <div key={i} className="skel" style={{ height: "16px", width: `${w}px`, maxWidth: "100%", borderRadius: "6px", marginBottom: "16px" }} />
                    ))}
                </div>
            </>
        );
    }

    if (error || !user) {
        return (
            <>
                <div style={{ marginBottom: "20px" }}>{back}</div>
                <div className="card" style={{ color: "#8f1d1d", font: "400 14px 'Figtree',sans-serif" }}>
                    {error ?? "User not found."}
                </div>
            </>
        );
    }

    const p = user.physioProfile;
    const discipline = p ? (DISCIPLINE_LABELS[p.discipline as keyof typeof DISCIPLINE_LABELS] ?? p.discipline) : null;
    const idTypeLabel = p?.idType ? (ID_TYPE_LABELS[p.idType as IdType] ?? p.idType) : "Government ID";
    const roleLabel = user.role === "PHYSIO" ? "Professional" : cap(user.role);

    return (
        <>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px", flexWrap: "wrap" }}>
                {back}
                <h1 style={{ font: "700 26px 'Figtree',sans-serif", margin: 0 }}>{p ? "Professional details" : "User details"}</h1>
            </div>

            {/* Header */}
            <div className="card">
                <div style={{ display: "flex", gap: "16px", alignItems: "center", flexWrap: "wrap" }}>
                    {p?.photoUrl ? (
                        <a href={p.photoUrl} target="_blank" rel="noopener noreferrer">
                            <img src={p.photoUrl} alt="Profile" style={{ width: "80px", height: "80px", borderRadius: "50%", objectFit: "cover", border: "2px solid #d9e3ec", display: "block" }} />
                        </a>
                    ) : (
                        <div style={{ width: "80px", height: "80px", borderRadius: "50%", background: "#d9e3ec", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", font: "700 28px 'Figtree',sans-serif", color: "#4f6478" }}>
                            {user.name.charAt(0).toUpperCase()}
                        </div>
                    )}
                    <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                        <div style={{ font: "700 22px 'Figtree',sans-serif" }}>{user.name}</div>
                        <div style={{ font: "500 14px 'Figtree',sans-serif", color: "#4f6478", marginTop: "2px" }}>
                            {discipline ?? roleLabel}
                        </div>
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "8px" }}>
                            <span className={STATUS_CHIP[user.status] ?? "chip"} style={{ fontSize: "12px" }}>Account: {cap(user.status)}</span>
                            {p && (
                                <span className={LICENCE_CHIP[p.licenceStatus] ?? "chip"} style={{ fontSize: "12px" }}>
                                    {LICENCE_LABEL[p.licenceStatus] ?? cap(p.licenceStatus)}
                                </span>
                            )}
                        </div>
                    </div>
                    {p?.licenceStatus === "UNVERIFIED" && (
                        <Link href={`/admin/physios/${user.id}`} className="btn" style={{ flexShrink: 0 }}>Review application</Link>
                    )}
                </div>
            </div>

            <Section title="Contact & account">
                <Grid>
                    <Field label="Email" value={user.email} />
                    <Field label="Phone" value={user.phone} />
                    <Field label="Role" value={roleLabel} />
                    <Field label="Email verified" value={user.emailVerifiedAt ? `Yes · ${fmtDate(user.emailVerifiedAt)}` : "No"} />
                    <Field label="Joined" value={fmtDate(user.createdAt, true)} />
                    <Field label="Appointments" value={String(user.appointmentCount)} />
                </Grid>
            </Section>

            {p ? (
                <>
                    <Section title="Verification">
                        <Grid>
                            <Field label="Status" value={LICENCE_LABEL[p.licenceStatus] ?? cap(p.licenceStatus)} />
                            <Field label="Application submitted" value={fmtDate(p.createdAt, true)} />
                            <Field label="Verified on" value={fmtDate(p.verifiedAt, true)} />
                            <Field label="MRTB register checked" value={fmtDate(p.mrtbCheckedAt, true)} />
                            {p.rejectedAt && <Field label="Rejected on" value={fmtDate(p.rejectedAt, true)} />}
                        </Grid>
                        {p.rejectionReason && (
                            <div style={{ marginTop: "14px", padding: "10px 12px", borderRadius: "10px", background: "#fde8e8", color: "#8f1d1d", font: "400 14px/1.5 'Figtree',sans-serif" }}>
                                <strong>Rejection reason:</strong> {p.rejectionReason}
                            </div>
                        )}
                    </Section>

                    <Section title="Experience & current practice">
                        <Grid>
                            <Field label="Years of experience" value={p.yearsOfExperience != null ? String(p.yearsOfExperience) : null} />
                            <Field label="Currently practising" value={p.currentlyPracticing == null ? null : p.currentlyPracticing ? "Yes" : "No"} />
                            {p.currentlyPracticing && <Field label="Where" value={p.practiceName} />}
                            {p.currentlyPracticing && <Field label="City / state" value={p.practiceLocation} />}
                        </Grid>
                        {p.yearsOfExperience == null && (
                            <div style={{ marginTop: "12px", font: "400 13px 'Figtree',sans-serif", color: "#7a4f00" }}>
                                Not provided yet. This professional joined before these details were required and will be asked to add them at their next login.
                            </div>
                        )}
                    </Section>

                    <Section title="Credentials & documents">
                        <Grid>
                            <Field label="MRTB registration number" value={p.licenceNo} />
                            <Field label="MRTB / licensing body" value={p.licensingBody} />
                            <Field label="ID type" value={p.idType ? idTypeLabel : null} />
                            <Field label={`${idTypeLabel} number`} value={p.ninNumber} />
                        </Grid>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(240px,1fr))", gap: "14px", marginTop: "18px" }}>
                            <DocCard url={p.licenceDocUrl} label="MRTB licence document" />
                            <DocCard url={p.certificateUrl} label="University / training certificate" />
                            <DocCard url={p.ninDocUrl} label={`${idTypeLabel} document`} />
                            <DocCard url={p.photoUrl} label="Profile photo" />
                        </div>
                    </Section>

                    <Section title="Practice profile">
                        <Grid>
                            <Field label="Discipline" value={discipline} />
                            <Field label="Service area" value={p.serviceArea} />
                            <Field label="Specialties" value={p.specialties.join(", ")} />
                            <Field label="Languages" value={p.languages.join(", ")} />
                            <Field label="Session types" value={p.sessionTypes.map(cap).join(", ")} />
                            <Field label="Session length" value={`${p.sessionMinutes} min (+${p.bufferMinutes} min buffer)`} />
                            <Field label="Rate" value={p.rateKobo ? `₦${(p.rateKobo / 100).toLocaleString("en-NG")}` : null} />
                            <Field label="Accepting patients" value={p.acceptingPatients ? "Yes" : "No"} />
                            <Field label="Pilot participant" value={p.pilotParticipant ? "Yes" : "No"} />
                        </Grid>
                        <div style={{ marginTop: "16px" }}>
                            <div style={{ font: "500 12px 'Figtree',sans-serif", color: "#4f6478", marginBottom: "3px" }}>Bio</div>
                            <div style={{ font: "400 14px/1.6 'Figtree',sans-serif", color: "#022449", whiteSpace: "pre-wrap" }}>
                                {p.bio || <span style={{ color: "#b4c4d3" }}>—</span>}
                            </div>
                        </div>
                    </Section>
                </>
            ) : user.role === "PHYSIO" ? (
                <Section title="Professional profile">
                    <div style={{ font: "400 14px 'Figtree',sans-serif", color: "#4f6478" }}>
                        This professional hasn&apos;t submitted an application or uploaded any credentials yet.
                    </div>
                </Section>
            ) : null}
        </>
    );
}
