const BORDER = "#d9e3ec";

export default function Loading() {
    return (
        <div style={{ fontFamily: "'Figtree',system-ui,sans-serif" }}>
            {/* Title + search */}
            <div style={{ marginBottom: 20, display: "flex", flexDirection: "column", gap: 12 }}>
                <div className="skel" style={{ height: 26, width: 90 }} />
                <div className="skel" style={{ height: 42, borderRadius: 10 }} />
            </div>

            {/* Patient rows */}
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 12, padding: "14px 20px", display: "flex", alignItems: "center", gap: 14 }}>
                        <div className="skel" style={{ width: 40, height: 40, borderRadius: "50%", flexShrink: 0 }} />
                        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                            <div className="skel" style={{ height: 15, width: `${45 + (i % 3) * 12}%` }} />
                            <div className="skel" style={{ height: 12, width: `${30 + (i % 2) * 15}%` }} />
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 5, alignItems: "flex-end", flexShrink: 0 }}>
                            <div className="skel" style={{ height: 12, width: 55 }} />
                            <div className="skel" style={{ height: 12, width: 70 }} />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
