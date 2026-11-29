const BORDER = "#d9e3ec";

export default function Loading() {
    return (
        <div style={{ fontFamily: "'Figtree',system-ui,sans-serif" }}>
            <div className="skel" style={{ height: 26, width: 100, marginBottom: 20 }} />

            {/* Tab bar */}
            <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
                {[70, 60, 55].map((w, i) => (
                    <div key={i} className="skel" style={{ height: 34, width: w, borderRadius: 99 }} />
                ))}
            </div>

            {/* Referral cards */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {[1, 2, 3].map((i) => (
                    <div key={i} style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <div className="skel" style={{ height: 15, width: "45%" }} />
                            <div className="skel" style={{ height: 22, width: 72, borderRadius: 99 }} />
                        </div>
                        <div style={{ display: "flex", gap: 8 }}>
                            <div className="skel" style={{ height: 22, width: 90, borderRadius: 99 }} />
                            <div className="skel" style={{ height: 22, width: 60, borderRadius: 99 }} />
                        </div>
                        <div className="skel" style={{ height: 13, width: "80%" }} />
                        <div className="skel" style={{ height: 13, width: "55%" }} />
                    </div>
                ))}
            </div>
        </div>
    );
}
