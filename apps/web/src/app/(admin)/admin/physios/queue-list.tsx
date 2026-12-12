"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, ExternalLink } from "lucide-react";
import { DISCIPLINE_LABELS } from "@physio/shared";

export type Pending = {
    userId: string; discipline: string; licenceNo: string;
    licensingBody: string | null; licenceDocUrl: string | null;
    serviceArea: string;
    user: { name: string; email: string; createdAt: string };
};

const discipline = (d: string) => DISCIPLINE_LABELS[d as keyof typeof DISCIPLINE_LABELS] ?? d;
const initials = (n: string) => n.split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase();
const isImage = (u: string) => /\.(jpg|jpeg|png|webp)(\?|$)/i.test(u);

/** "2h", "5h", "1d": how long the application has waited. */
function waited(iso: string) {
    const h = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000));
    return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

function useIsDesktop() {
    const [d, setD] = useState(false);
    useEffect(() => {
        const mq = window.matchMedia("(min-width: 1024px)");
        const on = () => setD(mq.matches);
        on(); mq.addEventListener("change", on);
        return () => mq.removeEventListener("change", on);
    }, []);
    return d;
}

/**
 * Phones: a full-width list; a row opens the detail page.
 * Desktop: split panel, the row shows a preview on the right with "Open full review".
 */
export function QueueList({ pending }: { pending: Pending[] }) {
    const isDesktop = useIsDesktop();
    const [selectedId, setSelectedId] = useState<string | null>(pending[0]?.userId ?? null);
    const selected = pending.find(p => p.userId === selectedId) ?? null;

    return (
        <div className="aq-split">
            <div className="card aq-list" aria-label="Waiting for review">
                <h2 className="aq-h2">Waiting <span className="aq-count">{pending.length}</span></h2>
                {pending.length === 0 ? (
                    <p className="aq-muted" style={{ margin: "8px 0 12px" }}>No professionals waiting for verification.</p>
                ) : (
                    <ul className="aq-rows">
                        {pending.map(p => (
                            <li key={p.userId}>
                                <Link href={`/admin/physios/${p.userId}`} className="aq-row"
                                    aria-current={isDesktop && selectedId === p.userId ? "true" : undefined}
                                    onClick={(e) => { if (isDesktop) { e.preventDefault(); setSelectedId(p.userId); } }}>
                                    <span className="aq-avatar" aria-hidden>{initials(p.user.name)}</span>
                                    <span style={{ flex: 1, minWidth: 0 }}>
                                        <span className="aq-name">{p.user.name}</span>
                                        <span className="aq-muted" style={{ display: "block" }}>{discipline(p.discipline)} · MRTB</span>
                                    </span>
                                    <span className="aq-wait" title={`Submitted ${new Date(p.user.createdAt).toLocaleString("en-GB")}`}>
                                        <span className="r-sr-only">Waiting </span>{waited(p.user.createdAt)}
                                    </span>
                                    <ChevronRight size={20} strokeWidth={2} aria-hidden />
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <div className="card aq-preview only-desktop" aria-live="polite">
                {selected ? (
                    <>
                        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 10 }}>
                            <div>
                                <h2 style={{ font: "700 22px 'Figtree',sans-serif", margin: 0 }}>{selected.user.name}</h2>
                                <div className="aq-muted" style={{ marginTop: 2 }}>
                                    {discipline(selected.discipline)} · Waiting {waited(selected.user.createdAt)}
                                </div>
                            </div>
                            <span className="chip warn" style={{ alignSelf: "flex-start" }}>Pending</span>
                        </div>
                        <dl className="aq-fields">
                            {[
                                ["MRTB number", selected.licenceNo],
                                ["MRTB body", selected.licensingBody ?? "—"],
                                ["Email", selected.user.email],
                                ["City", selected.serviceArea || "—"],
                            ].map(([k, v]) => (
                                <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
                            ))}
                        </dl>
                        {selected.licenceDocUrl ? (
                            <a href={selected.licenceDocUrl} target="_blank" rel="noopener noreferrer" className="aq-doc">
                                {isImage(selected.licenceDocUrl)
                                    ? <img src={selected.licenceDocUrl} alt="MRTB document, opens full size" />
                                    : <span className="aq-doc-file">MRTB document <ExternalLink size={16} strokeWidth={2} aria-hidden /></span>}
                            </a>
                        ) : (
                            <div className="aq-doc aq-doc-file aq-muted">No MRTB document uploaded</div>
                        )}
                        <Link href={`/admin/physios/${selected.userId}`} className="btn" style={{ marginTop: 18, minHeight: 48 }}>Open full review</Link>
                    </>
                ) : (
                    <p className="aq-muted" style={{ margin: 0 }}>Select a professional from the list to see their details.</p>
                )}
            </div>
        </div>
    );
}
