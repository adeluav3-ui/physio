const BORDER = "#d9e3ec";

function ApptCardSkel({ wide = false }: { wide?: boolean }) {
    return (
        <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 16, padding: "14px 20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
                    <div className="skel" style={{ height: 15, width: wide ? "52%" : "60%" }} />
                    <div className="skel" style={{ height: 13, width: "72%" }} />
                    <div className="skel" style={{ height: 12, width: "35%" }} />
                </div>
                <div className="skel" style={{ height: 24, width: 76, borderRadius: 99, flexShrink: 0 }} />
            </div>
            <div className="skel" style={{ height: 13, width: 90, marginTop: 4 }} />
        </div>
    );
}

export default function Loading() {
    return (
        <div style={{ maxWidth: 600, padding: "24px 20px", fontFamily: "'Figtree',system-ui,sans-serif" }}>
            <div className="skel" style={{ height: 28, width: 180, marginBottom: 24 }} />

            {/* Upcoming section */}
            <div style={{ marginBottom: 24 }}>
                <div className="skel" style={{ height: 13, width: 80, marginBottom: 10, borderRadius: 4 }} />
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <ApptCardSkel />
                    <ApptCardSkel wide />
                </div>
            </div>

            {/* Past section */}
            <div>
                <div className="skel" style={{ height: 13, width: 50, marginBottom: 10, borderRadius: 4 }} />
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <ApptCardSkel wide />
                    <ApptCardSkel />
                    <ApptCardSkel wide />
                </div>
            </div>
        </div>
    );
}
