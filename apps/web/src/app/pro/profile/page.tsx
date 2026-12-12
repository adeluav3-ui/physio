"use client";

import { useEffect, useState } from "react";
import { FileUpload } from "@/components/file-upload";
import { ExperienceFields } from "@/components/experience-fields";
import { isExperienceIncomplete } from "@/lib/experience";
import { DISCIPLINE_LABELS } from "@physio/shared";

type Profile = {
    userId: string;
    discipline: string;
    licensingBody: string | null;
    licenceStatus: string;
    bio: string;
    specialties: string[];
    languages: string[];
    serviceArea: string;
    photoUrl: string | null;
    sessionTypes: string[];
    sessionMinutes: number;
    bufferMinutes: number;
    acceptingPatients: boolean;
    yearsOfExperience: number | null;
    currentlyPracticing: boolean | null;
    practiceName: string | null;
    practiceLocation: string | null;
    user: { name: string };
};

const DISCIPLINES = Object.entries(DISCIPLINE_LABELS) as [string, string][];
const SESSION_TYPES = ["VIDEO", "AUDIO", "CHAT"];
const SESSION_TYPE_LABELS: Record<string, string> = { VIDEO: "Video call", AUDIO: "Audio call", CHAT: "Chat only" };
const LANGUAGES = ["English", "Yoruba", "Igbo", "Hausa", "French", "Pidgin"];

export default function ProProfilePage() {
    const [profile, setProfile] = useState<Profile | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Editable fields
    const [displayName, setDisplayName] = useState("");
    const [discipline, setDiscipline] = useState("");
    const [licensingBody, setLicensingBody] = useState("");
    const [photoUrl, setPhotoUrl] = useState("");
    const [bio, setBio] = useState("");
    const [specialties, setSpecialties] = useState("");
    const [languages, setLanguages] = useState<string[]>([]);
    const [serviceArea, setServiceArea] = useState("");
    const [sessionTypes, setSessionTypes] = useState<string[]>([]);
    const [accepting, setAccepting] = useState(true);
    const [years, setYears] = useState("");
    const [practicing, setPracticing] = useState<boolean | null>(null);
    const [practiceName, setPracticeName] = useState("");
    const [practiceLocation, setPracticeLocation] = useState("");
    // Profiles created before experience details were required must complete them.
    const [needsExperience, setNeedsExperience] = useState(false);

    useEffect(() => {
        fetch("/api/proxy/physios/me")
            .then((r) => (r.ok ? r.json() : null))
            .then((p: Profile | null) => {
                if (!p) return;
                setProfile(p);
                setDisplayName(p.user.name ?? "");
                setDiscipline(p.discipline ?? "");
                setLicensingBody(p.licensingBody ?? "");
                setPhotoUrl(p.photoUrl ?? "");
                setBio(p.bio ?? "");
                setSpecialties((p.specialties ?? []).join(", "));
                setLanguages(p.languages ?? []);
                setServiceArea(p.serviceArea ?? "");
                setSessionTypes(p.sessionTypes ?? []);
                setAccepting(p.acceptingPatients ?? true);
                setYears(p.yearsOfExperience === null || p.yearsOfExperience === undefined ? "" : String(p.yearsOfExperience));
                setPracticing(p.currentlyPracticing ?? null);
                setPracticeName(p.practiceName ?? "");
                setPracticeLocation(p.practiceLocation ?? "");
                const incomplete = isExperienceIncomplete(p);
                setNeedsExperience(incomplete);
                if (incomplete) {
                    // Arriving from the login prompt — bring the section into view.
                    setTimeout(() => document.getElementById("experience")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
                }
            })
            .catch(() => { })
            .finally(() => setLoading(false));
    }, []);

    function toggleLanguage(lang: string) {
        setLanguages((prev) => prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]);
    }

    function toggleSessionType(t: string) {
        setSessionTypes((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]);
    }

    async function save() {
        setSaving(true);
        setError(null);
        setSaved(false);
        try {
            if (sessionTypes.length === 0) throw new Error("Select at least one session type.");
            if (!/^\d+$/.test(years.trim())) throw new Error("Enter your years of experience as a whole number.");
            if (Number(years) > 70) throw new Error("Enter a realistic number of years of experience.");
            if (practicing === null) throw new Error("Tell us whether you are currently practising.");
            if (practicing && !practiceName.trim()) throw new Error("Enter where you currently practise.");
            if (practicing && !practiceLocation.trim()) throw new Error("Enter the city/state of your current practice.");

            // Update profile fields
            const r1 = await fetch("/api/proxy/physios/me", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: displayName.trim(),
                    bio: bio.trim(),
                    discipline,
                    licensingBody: licensingBody.trim(),
                    specialties: specialties.split(",").map((s) => s.trim()).filter(Boolean),
                    languages,
                    serviceArea: serviceArea.trim(),
                    sessionTypes,
                    yearsOfExperience: Number(years),
                    currentlyPracticing: practicing,
                    ...(practicing ? { practiceName: practiceName.trim(), practiceLocation: practiceLocation.trim() } : {}),
                    ...(photoUrl ? { photoUrl } : {}),
                }),
            });
            if (!r1.ok) {
                const b = await r1.json().catch(() => ({}));
                throw new Error((b as { message?: string }).message ?? "Failed to save profile.");
            }

            // Update settings
            const r2 = await fetch("/api/proxy/physios/me/settings", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ acceptingPatients: accepting }),
            });
            if (!r2.ok) {
                const b = await r2.json().catch(() => ({}));
                throw new Error((b as { message?: string }).message ?? "Failed to save settings.");
            }

            setNeedsExperience(false);
            setSaved(true);
            setTimeout(() => setSaved(false), 3000);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setSaving(false);
        }
    }

    if (loading) {
        return <div className="muted" style={{ font: "400 15px 'Figtree',sans-serif", padding: "20px 0" }}>Loading…</div>;
    }

    if (!profile) {
        return <div className="muted" style={{ font: "400 15px 'Figtree',sans-serif", padding: "20px 0" }}>Could not load profile.</div>;
    }

    const initials = profile.user.name.split(" ").slice(0, 2).map((w: string) => w[0]).join("").toUpperCase();

    return (
        <div style={{ maxWidth: "680px" }}>
            {needsExperience && (
                <div role="alert" style={{ background: "#fff7e6", border: "1px solid #fcd34d", borderRadius: "14px", padding: "14px 16px", marginBottom: 20 }}>
                    <div style={{ font: "700 15px 'Figtree',sans-serif", color: "#7a4f00" }}>Complete your profile</div>
                    <div style={{ font: "400 14px/1.5 'Figtree',sans-serif", color: "#7a4f00", marginTop: 4 }}>
                        Please add your years of experience and current practice status below, then tap <strong>Save changes</strong>.
                        Patients will see your years of experience on your profile.
                    </div>
                </div>
            )}

            {/* Profile header card */}
            <div className="card" style={{ display: "flex", alignItems: "center", gap: 16, padding: "16px 20px", marginBottom: 20 }}>
                {profile.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.photoUrl} alt={profile.user.name} style={{ width: 72, height: 72, borderRadius: 99, objectFit: "cover", flexShrink: 0 }} />
                ) : (
                    <div style={{ width: 72, height: 72, borderRadius: 99, background: "#e6f4e1", color: "#0f5a08", display: "flex", alignItems: "center", justifyContent: "center", font: "700 24px 'Figtree',sans-serif", flexShrink: 0 }}>
                        {initials}
                    </div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ font: "700 18px 'Figtree',sans-serif", color: "#022449" }}>{profile.user.name}</div>
                    <div style={{ font: "400 14px 'Figtree',sans-serif", color: "#4f6478", marginTop: 2 }}>
                        {profile.discipline.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c: string) => c.toUpperCase())}
                    </div>
                </div>
                <span className={`chip ${profile.licenceStatus === "VERIFIED" ? "ok" : "warn"}`} style={{ flexShrink: 0 }}>
                    {profile.licenceStatus === "VERIFIED" ? "MRTB verified" : profile.licenceStatus.toLowerCase()}
                </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>

                {/* Name */}
                <div className="card">
                    <label className="flabel" htmlFor="p-name">Full name</label>
                    <input
                        id="p-name"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="in"
                        placeholder="Your full name as it appears to patients"
                    />
                </div>

                {/* Discipline */}
                <div className="card">
                    <div className="flabel">Discipline</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "4px" }}>
                        {DISCIPLINES.map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                onClick={() => setDiscipline(key)}
                                style={{
                                    minHeight: 44, padding: "0 16px", borderRadius: "99px", cursor: "pointer",
                                    font: "600 14px 'Figtree',sans-serif", border: "1.5px solid",
                                    borderColor: discipline === key ? "#1b7d0e" : "#c3d1de",
                                    background: discipline === key ? "#e6f4e1" : "#fff",
                                    color: discipline === key ? "#0f5a08" : "#022449",
                                    display: "inline-flex", alignItems: "center", fontFamily: "inherit",
                                }}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Experience & current practice */}
                <div
                    id="experience"
                    className="card"
                    style={{ display: "grid", gap: "18px", scrollMarginTop: "80px", ...(needsExperience ? { borderColor: "#fcd34d", boxShadow: "0 0 0 3px #fff3cf" } : {}) }}
                >
                    <div>
                        <div className="flabel" style={{ marginBottom: 0 }}>Experience & current practice</div>
                        {needsExperience && (
                            <div style={{ font: "600 12px 'Figtree',sans-serif", color: "#b45309", marginTop: "4px" }}>Required</div>
                        )}
                    </div>
                    <ExperienceFields
                        years={years} setYears={setYears}
                        practicing={practicing} setPracticing={setPracticing}
                        practiceName={practiceName} setPracticeName={setPracticeName}
                        practiceLocation={practiceLocation} setPracticeLocation={setPracticeLocation}
                    />
                </div>

                {/* MRTB number */}
                <div className="card">
                    <label className="flabel" htmlFor="p-licensing">MRTB registration number</label>
                    <input
                        id="p-licensing"
                        type="text"
                        value={licensingBody}
                        onChange={(e) => setLicensingBody(e.target.value)}
                        className="in"
                        placeholder="Your MRTB number"
                    />
                </div>

                {/* Accepting toggle */}
                <div className="card" style={{ display: "flex", alignItems: "center", gap: "16px", padding: "16px 20px" }}>
                    <div style={{ flex: 1 }}>
                        <div style={{ font: "600 15px 'Figtree',sans-serif" }}>Accepting new patients</div>
                        <div className="muted" style={{ font: "400 13px 'Figtree',sans-serif", marginTop: "2px" }}>
                            When off, you won&apos;t appear in search results.
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setAccepting((v) => !v)}
                        style={{
                            width: "52px", height: "30px", borderRadius: "15px", border: "none", cursor: "pointer",
                            background: accepting ? "#1b7d0e" : "#c3d1de", transition: "background .2s", position: "relative",
                        }}
                    >
                        <span style={{
                            position: "absolute", top: "3px",
                            left: accepting ? "26px" : "4px",
                            width: "24px", height: "24px", borderRadius: "50%", background: "#fff",
                            transition: "left .2s", display: "block",
                        }} />
                    </button>
                </div>

                {/* Profile photo */}
                <div className="card">
                    <div className="flabel">Profile photo</div>
                    <p className="muted" style={{ font: "400 13px 'Figtree',sans-serif", margin: "0 0 12px" }}>
                        Shown to patients on your public profile and in search results.
                    </p>
                    <FileUpload
                        label=""
                        accept=".jpg,.jpeg,.png,.webp"
                        value={photoUrl}
                        onChange={setPhotoUrl}
                        preview={true}
                        hint="JPG, PNG or WEBP · max 8 MB"
                    />
                </div>

                {/* Bio */}
                <div className="card">
                    <label className="flabel" htmlFor="bio">Professional bio</label>
                    <textarea
                        id="bio"
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        rows={4}
                        className="in"
                        style={{ minHeight: "96px", padding: "10px 12px", resize: "vertical" }}
                        placeholder="Describe your experience, qualifications, and approach to care…"
                    />
                </div>

                {/* Specialties */}
                <div className="card">
                    <label className="flabel" htmlFor="spec">Areas of practice</label>
                    <input
                        id="spec"
                        type="text"
                        value={specialties}
                        onChange={(e) => setSpecialties(e.target.value)}
                        className="in"
                        placeholder="e.g. Shoulder, Back and neck, Post-op, Sports"
                    />
                    <p className="muted" style={{ font: "400 12px 'Figtree',sans-serif", marginTop: "6px" }}>Separate with commas. Patients search by these terms.</p>
                </div>

                {/* Languages */}
                <div className="card">
                    <div className="flabel">Languages spoken</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "4px" }}>
                        {LANGUAGES.map((lang) => (
                            <button
                                key={lang}
                                type="button"
                                onClick={() => toggleLanguage(lang)}
                                style={{
                                    minHeight: 44, padding: "0 16px", borderRadius: "99px", cursor: "pointer",
                                    font: "600 14px 'Figtree',sans-serif", border: "1.5px solid",
                                    borderColor: languages.includes(lang) ? "#1b7d0e" : "#c3d1de",
                                    background: languages.includes(lang) ? "#e6f4e1" : "#fff",
                                    color: languages.includes(lang) ? "#0f5a08" : "#022449",
                                    display: "inline-flex", alignItems: "center", fontFamily: "inherit",
                                }}
                            >
                                {lang}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Session types */}
                <div className="card">
                    <div className="flabel">Session types offered</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "4px" }}>
                        {SESSION_TYPES.map((t) => (
                            <button
                                key={t}
                                type="button"
                                onClick={() => toggleSessionType(t)}
                                style={{
                                    minHeight: 44, padding: "0 16px", borderRadius: "99px", cursor: "pointer",
                                    font: "600 14px 'Figtree',sans-serif", border: "1.5px solid",
                                    borderColor: sessionTypes.includes(t) ? "#1b7d0e" : "#c3d1de",
                                    background: sessionTypes.includes(t) ? "#e6f4e1" : "#fff",
                                    color: sessionTypes.includes(t) ? "#0f5a08" : "#022449",
                                    display: "inline-flex", alignItems: "center", fontFamily: "inherit",
                                }}
                            >
                                {SESSION_TYPE_LABELS[t]}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Service area */}
                <div className="card">
                    <label className="flabel" htmlFor="area">Service area</label>
                    <input
                        id="area"
                        type="text"
                        value={serviceArea}
                        onChange={(e) => setServiceArea(e.target.value)}
                        className="in"
                        placeholder="e.g. Lagos Island, Victoria Island, Lekki"
                    />
                </div>

                {error && (
                    <div style={{ background: "#fff0ef", border: "1px solid #f9b8b8", borderRadius: "12px", padding: "12px 16px", font: "400 14px 'Figtree',sans-serif", color: "#c90000" }}>
                        {error}
                    </div>
                )}

                {saved && (
                    <div style={{ background: "#e8f7e5", border: "1px solid #b6dcc2", borderRadius: "12px", padding: "12px 16px", font: "400 14px 'Figtree',sans-serif", color: "#1d5c34" }}>
                        Profile saved successfully.
                    </div>
                )}

                {/* Desktop: left-aligned save button */}
                <button
                    type="button"
                    disabled={saving}
                    onClick={save}
                    className="btn hidden md:inline-flex"
                    style={{ alignSelf: "flex-start", minWidth: "140px" }}
                >
                    {saving ? "Saving…" : "Save changes"}
                </button>
            </div>

            {/* Mobile: sticky full-width save button */}
            <div className="md:hidden" style={{
                position: "sticky", bottom: 0,
                background: "#fff", borderTop: "1px solid #d9e3ec",
                padding: "12px 16px",
                paddingBottom: "calc(12px + env(safe-area-inset-bottom))",
                marginLeft: -16, marginRight: -16,
                zIndex: 10,
            }}>
                <button type="button" disabled={saving} onClick={save} className="btn"
                    style={{ width: "100%", minHeight: 48, opacity: saving ? 0.7 : 1 }}>
                    {saving ? "Saving…" : "Save changes"}
                </button>
            </div>
        </div>
    );
}
