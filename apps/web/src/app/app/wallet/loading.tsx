const NAV = "#022449";
const BORDER = "#d9e3ec";

export default function Loading() {
    return (
        <div style={{ padding: "24px 20px", maxWidth: 480, margin: "0 auto", display: "flex", flexDirection: "column", gap: 14, fontFamily: "'Figtree',system-ui,sans-serif" }}>
            {/* Page title */}
            <div className="skel" style={{ height: 28, width: 80 }} />

            {/* Balance card */}
            <div style={{ background: NAV, borderRadius: 16, padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="skel" style={{ height: 13, width: 90, background: "rgba(255,255,255,0.18)" }} />
                <div className="skel" style={{ height: 36, width: 160, background: "rgba(255,255,255,0.28)" }} />
                <div className="skel" style={{ height: 44, borderRadius: 12, marginTop: 6, background: "rgba(255,255,255,0.22)" }} />
            </div>

            {/* Transaction list */}
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="skel" style={{ height: 15, width: 100 }} />
                {[1, 2, 3, 4].map((i) => (
                    <div key={i} style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 12, padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            <div className="skel" style={{ height: 14, width: 100 + (i % 2) * 30 }} />
                            <div className="skel" style={{ height: 12, width: 70 }} />
                        </div>
                        <div className="skel" style={{ height: 15, width: 65, flexShrink: 0 }} />
                    </div>
                ))}
            </div>
        </div>
    );
}
