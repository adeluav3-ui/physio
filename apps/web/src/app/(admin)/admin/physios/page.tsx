import { apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { QueueList } from "./queue-list";

type Pending = {
    userId: string; discipline: string; licenceNo: string;
    licensingBody: string | null; licenceDocUrl: string | null;
    certificateUrl: string | null; idType: string | null;
    ninNumber: string | null; ninDocUrl: string | null;
    photoUrl: string | null; specialties: string[];
    bio: string; serviceArea: string; sessionTypes: string[];
    user: { name: string; email: string; createdAt: string };
};

export default async function AdminVerificationPage() {
    await requireSession(["ADMIN"]);
    let pending: Pending[] = [];
    try { pending = await apiFetch<Pending[]>("/physios/admin/pending"); } catch { /* empty */ }

    return (
        <>
            <h1 style={{ font: "700 28px 'Figtree',sans-serif", margin: 0 }}>Specialist queue</h1>
            <p className="aq-muted" style={{ margin: "4px 0 0" }}>{pending.length} waiting</p>

            {/* Stats */}
            <div className="aq-stats">
                {[
                    { label: "Waiting for review", value: pending.length },
                    { label: "Open incidents", value: "—" },
                    { label: "Stalled referrals", value: "—" },
                    { label: "Disputed payments", value: "—" },
                ].map(s => (
                    <div key={s.label} className="card">
                        <div className="aq-muted" style={{ fontSize: 14 }}>{s.label}</div>
                        <div style={{ font: "700 28px 'Figtree',sans-serif" }}>{s.value}</div>
                    </div>
                ))}
            </div>

            <QueueList pending={pending} />
        </>
    );
}
