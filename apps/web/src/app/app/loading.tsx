const NAV = "#022449";
const BORDER = "#d9e3ec";

export default function PatientLoading() {
    return (
        <div style={{ padding: "24px 20px", display: "flex", flexDirection: "column", gap: 14, maxWidth: 480, margin: "0 auto", fontFamily: "'Figtree',system-ui,sans-serif" }}>
            {/* Greeting */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div className="skel" style={{ height: 14, width: 110 }} />
                <div className="skel" style={{ height: 30, width: 100 }} />
            </div>

            {/* My Specialist card */}
            <div>
                <div className="skel" style={{ height: 18, width: 120, marginBottom: 10 }} />
                <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: 16 }}>
                    <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 14 }}>
                        <div className="skel" style={{ width: 48, height: 48, borderRadius: "50%", flexShrink: 0 }} />
                        <div style={{ display: "flex", flexDirection: "column", gap: 7, flex: 1 }}>
                            <div className="skel" style={{ height: 15, width: "55%" }} />
                            <div className="skel" style={{ height: 13, width: "40%" }} />
                        </div>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                        <div className="skel" style={{ flex: 1, height: 40, borderRadius: 10 }} />
                        <div className="skel" style={{ flex: 1, height: 40, borderRadius: 10 }} />
                    </div>
                </div>
            </div>

            {/* Next session card (dark blue) */}
            <div style={{ background: NAV, borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="skel" style={{ height: 13, width: 90, background: "rgba(255,255,255,0.18)" }} />
                <div className="skel" style={{ height: 24, width: 180, background: "rgba(255,255,255,0.22)" }} />
                <div className="skel" style={{ height: 15, width: 140, background: "rgba(255,255,255,0.15)" }} />
                <div className="skel" style={{ height: 46, marginTop: 6, borderRadius: 12, background: "rgba(255,255,255,0.28)" }} />
            </div>

            {/* Today's tasks */}
            <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div className="skel" style={{ height: 17, width: 115 }} />
                    <div className="skel" style={{ height: 22, width: 72, borderRadius: 99 }} />
                </div>
                <div className="skel" style={{ height: 8, borderRadius: 99 }} />
                <div className="skel" style={{ height: 14, width: "40%" }} />
            </div>

            {/* Find a professional */}
            <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="skel" style={{ height: 15, width: 140 }} />
                <div className="skel" style={{ height: 13, width: "85%" }} />
                <div className="skel" style={{ height: 13, width: "60%" }} />
                <div className="skel" style={{ height: 14, width: 120, marginTop: 4 }} />
            </div>
        </div>
    );
}
