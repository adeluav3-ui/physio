import { apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";

type FeedbackEntry = {
    id: string;
    formType: "PATIENT_SESSION" | "SPECIALIST_SESSION" | "PATIENT_END_OF_PILOT" | "SPECIALIST_END_OF_PILOT";
    appointmentId: string | null;
    painScore: number | null;
    functionScore: number | null;
    overallRating: number | null;
    communicationRating: number | null;
    whatWentWell: string | null;
    whatCouldImprove: string | null;
    wouldRecommend: boolean | null;
    createdAt: string;
    submittedBy: {
        id: string;
        name: string;
        email: string;
        role: string;
    };
};

function Stars({ n }: { n: number | null }) {
    if (!n) return <span className="muted">—</span>;
    return <span style={{ color: "#f59e0b" }}>{"★".repeat(n)}{"☆".repeat(5 - n)}</span>;
}

function Score({ n }: { n: number | null }) {
    if (n === null) return <span className="muted">—</span>;
    return <span>{n}/10</span>;
}

const FORM_LABELS: Record<string, string> = {
    PATIENT_SESSION: "Patient (session)",
    SPECIALIST_SESSION: "Specialist (session)",
    PATIENT_END_OF_PILOT: "Patient (pilot end)",
    SPECIALIST_END_OF_PILOT: "Specialist (pilot end)",
};

export default async function FeedbackAdminPage() {
    await requireSession(["ADMIN"]);

    let entries: FeedbackEntry[] = [];
    try {
        entries = await apiFetch<FeedbackEntry[]>("/feedback/admin/list");
    } catch { /* empty */ }

    return (
        <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px", flexWrap: "wrap", gap: "12px" }}>
                <div>
                    <h1 style={{ font: "700 28px 'Figtree',sans-serif", margin: 0 }}>Pilot feedback</h1>
                    <p className="muted" style={{ font: "400 14px 'Figtree',sans-serif", marginTop: "4px" }}>
                        {entries.length} response{entries.length !== 1 ? "s" : ""} submitted
                    </p>
                </div>
                <a
                    href="/api/proxy/feedback/export/csv"
                    download
                    className="btn"
                    style={{ display: "inline-block" }}
                >
                    Export CSV
                </a>
            </div>

            {entries.length === 0 ? (
                <div className="card" style={{ textAlign: "center", padding: "40px 20px" }}>
                    <p className="muted" style={{ font: "400 15px 'Figtree',sans-serif" }}>
                        No feedback submitted yet. Responses will appear here after sessions are completed.
                    </p>
                </div>
            ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    {entries.map(e => (
                        <div key={e.id} className="card" style={{ padding: "18px 20px" }}>
                            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
                                <div>
                                    <span style={{
                                        display: "inline-block",
                                        padding: "2px 8px",
                                        borderRadius: "99px",
                                        font: "600 11px 'Figtree',sans-serif",
                                        background: e.formType.startsWith("PATIENT") ? "#e0f2fe" : "#fef3c7",
                                        color: e.formType.startsWith("PATIENT") ? "#0369a1" : "#92400e",
                                        marginBottom: "6px",
                                    }}>
                                        {FORM_LABELS[e.formType] ?? e.formType}
                                    </span>
                                    <div style={{ font: "600 15px 'Figtree',sans-serif" }}>{e.submittedBy.name}</div>
                                    <div className="muted" style={{ font: "400 13px 'Figtree',sans-serif" }}>{e.submittedBy.email}</div>
                                </div>
                                <div style={{ textAlign: "right" }}>
                                    <div className="muted" style={{ font: "400 12px 'Figtree',sans-serif" }}>
                                        {new Date(e.createdAt).toLocaleDateString("en-NG", {
                                            day: "numeric", month: "short", year: "numeric",
                                            hour: "2-digit", minute: "2-digit",
                                            timeZone: "Africa/Lagos",
                                        })} WAT
                                    </div>
                                    {e.appointmentId && (
                                        <div className="muted" style={{ font: "400 11px 'Figtree',sans-serif", marginTop: "2px" }}>
                                            Appt: {e.appointmentId.slice(0, 8)}…
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(140px,1fr))", gap: "10px", marginBottom: "12px" }}>
                                <div>
                                    <div className="muted" style={{ font: "500 11px 'Figtree',sans-serif", marginBottom: "2px" }}>Overall</div>
                                    <Stars n={e.overallRating} />
                                </div>
                                <div>
                                    <div className="muted" style={{ font: "500 11px 'Figtree',sans-serif", marginBottom: "2px" }}>Communication</div>
                                    <Stars n={e.communicationRating} />
                                </div>
                                {e.painScore !== null && (
                                    <div>
                                        <div className="muted" style={{ font: "500 11px 'Figtree',sans-serif", marginBottom: "2px" }}>Pain (0 none – 10 worst)</div>
                                        <Score n={e.painScore} />
                                    </div>
                                )}
                                {e.functionScore !== null && (
                                    <div>
                                        <div className="muted" style={{ font: "500 11px 'Figtree',sans-serif", marginBottom: "2px" }}>Function (10 = normal)</div>
                                        <Score n={e.functionScore} />
                                    </div>
                                )}
                                {e.wouldRecommend !== null && (
                                    <div>
                                        <div className="muted" style={{ font: "500 11px 'Figtree',sans-serif", marginBottom: "2px" }}>Would recommend</div>
                                        <span style={{ font: "600 13px 'Figtree',sans-serif", color: e.wouldRecommend ? "#0f6b4a" : "#b91c1c" }}>
                                            {e.wouldRecommend ? "Yes" : "No"}
                                        </span>
                                    </div>
                                )}
                            </div>

                            {(e.whatWentWell || e.whatCouldImprove) && (
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", borderTop: "1px solid #e8f0f7", paddingTop: "12px" }}>
                                    {e.whatWentWell && (
                                        <div>
                                            <div className="muted" style={{ font: "500 11px 'Figtree',sans-serif", marginBottom: "4px" }}>What went well</div>
                                            <p style={{ font: "400 13px 'Figtree',sans-serif", margin: 0 }}>{e.whatWentWell}</p>
                                        </div>
                                    )}
                                    {e.whatCouldImprove && (
                                        <div>
                                            <div className="muted" style={{ font: "500 11px 'Figtree',sans-serif", marginBottom: "4px" }}>What could improve</div>
                                            <p style={{ font: "400 13px 'Figtree',sans-serif", margin: 0 }}>{e.whatCouldImprove}</p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </>
    );
}
