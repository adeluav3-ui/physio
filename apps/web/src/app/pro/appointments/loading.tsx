const BORDER = "#d9e3ec";

function ApptRowSkel({ hasBtn }: { hasBtn: boolean }) {
    return (
        <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 12, padding: "14px 20px", display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 5 }}>
                <div className="skel" style={{ height: 15, width: "55%" }} />
                <div className="skel" style={{ height: 13, width: "72%" }} />
                <div className="skel" style={{ height: 12, width: "40%" }} />
            </div>
            {hasBtn && <div className="skel" style={{ height: 36, width: 60, borderRadius: 10, flexShrink: 0 }} />}
        </div>
    );
}

function SectionSkel({ label, rows, hasBtn }: { label: string; rows: number; hasBtn?: boolean }) {
    return (
        <div style={{ marginBottom: 24 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
                <div className="skel" style={{ height: 13, width: label === "Today" ? 50 : label === "Upcoming" ? 70 : 44, borderRadius: 4 }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {Array.from({ length: rows }).map((_, i) => <ApptRowSkel key={i} hasBtn={hasBtn ?? true} />)}
            </div>
        </div>
    );
}

export default function Loading() {
    return (
        <div style={{ fontFamily: "'Figtree',system-ui,sans-serif" }}>
            {/* Title + subtitle */}
            <div style={{ marginBottom: 24 }}>
                <div className="skel" style={{ height: 26, width: 100 }} />
                <div className="skel" style={{ height: 14, width: 180, marginTop: 6 }} />
            </div>
            <SectionSkel label="Today" rows={2} hasBtn />
            <SectionSkel label="Upcoming" rows={3} hasBtn={false} />
        </div>
    );
}
