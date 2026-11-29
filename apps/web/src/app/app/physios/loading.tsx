const BORDER = "#d9e3ec";

export default function Loading() {
    return (
        <div style={{ maxWidth: 680, margin: "0 auto", padding: "0 20px", fontFamily: "'Figtree',system-ui,sans-serif" }}>
            {/* Header */}
            <div style={{ padding: "18px 0 12px", display: "flex", flexDirection: "column", gap: 12 }}>
                <div className="skel" style={{ height: 26, width: 220 }} />
                {/* Search + filter row */}
                <div className="skel" style={{ height: 44, borderRadius: 12 }} />
                {/* Filter chips */}
                <div style={{ display: "flex", gap: 8, overflowX: "auto" }}>
                    {[80, 70, 90, 65, 75].map((w, i) => (
                        <div key={i} className="skel" style={{ height: 36, width: w, borderRadius: 99, flexShrink: 0 }} />
                    ))}
                </div>
            </div>

            {/* Professional cards */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingBottom: 24 }}>
                {[1, 2, 3].map((i) => (
                    <div key={i} style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
                        <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
                            <div className="skel" style={{ width: 56, height: 56, borderRadius: "50%", flexShrink: 0 }} />
                            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 7 }}>
                                <div className="skel" style={{ height: 16, width: "50%" }} />
                                <div className="skel" style={{ height: 13, width: "35%" }} />
                                <div style={{ display: "flex", gap: 6, marginTop: 2 }}>
                                    <div className="skel" style={{ height: 22, width: 72, borderRadius: 99 }} />
                                    <div className="skel" style={{ height: 22, width: 55, borderRadius: 99 }} />
                                </div>
                            </div>
                            <div className="skel" style={{ height: 15, width: 70, flexShrink: 0 }} />
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            <div className="skel" style={{ height: 13, width: "90%" }} />
                            <div className="skel" style={{ height: 13, width: "70%" }} />
                        </div>
                        <div className="skel" style={{ height: 44, borderRadius: 12 }} />
                    </div>
                ))}
            </div>
        </div>
    );
}
