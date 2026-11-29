const BORDER = "#d9e3ec";

export default function Loading() {
    return (
        <div style={{ padding: "24px 20px", maxWidth: 480, margin: "0 auto", display: "flex", flexDirection: "column", gap: 14, fontFamily: "'Figtree',system-ui,sans-serif" }}>
            {/* Title + subtitle */}
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="skel" style={{ height: 28, width: 160 }} />
                <div className="skel" style={{ height: 15, width: 130 }} />
            </div>

            {/* Progress bar */}
            <div className="skel" style={{ height: 8, borderRadius: 99 }} />

            {/* Exercise accordion rows */}
            {[62, 48, 55, 48].map((w, i) => (
                <div key={i} style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div className="skel" style={{ height: 16, width: `${w}%` }} />
                    <div className="skel" style={{ height: 14, width: 48, flexShrink: 0 }} />
                </div>
            ))}

            {/* Safety warning card */}
            <div style={{ background: "#fdf1d8", border: "1px solid #ecd49b", borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 7 }}>
                <div className="skel" style={{ height: 13, width: "90%", background: "rgba(0,0,0,0.08)" }} />
                <div className="skel" style={{ height: 13, width: "60%", background: "rgba(0,0,0,0.08)" }} />
            </div>
        </div>
    );
}
