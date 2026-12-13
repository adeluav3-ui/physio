"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Share2 } from "lucide-react";
import { exerciseLinkLabel, exerciseLinkUrl } from "@/lib/exercise-links";

/** QR code and link for one exercise link, with Copy, WhatsApp, Share and Download. */
export function ExerciseLinkShare({ token, big = false }: { token: string; big?: boolean }) {
    const link = exerciseLinkUrl(token);
    const [qr, setQr] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [canShare, setCanShare] = useState(false);

    useEffect(() => {
        QRCode.toDataURL(link, { width: 1024, margin: 2, errorCorrectionLevel: "M", color: { dark: "#022449", light: "#ffffff" } })
            .then(setQr).catch(() => setQr(null));
        setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
    }, [link]);

    const message = `Here are the exercises I have set for you. Open the link, follow each one and tap "Mark done" when you finish: ${link}`;
    const whatsapp = `https://wa.me/?text=${encodeURIComponent(message)}`;

    async function copy() {
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch { /* clipboard blocked: the link is shown to copy by hand */ }
    }

    async function share() {
        try { await navigator.share({ title: "Your exercises", text: message }); } catch { /* cancelled */ }
    }

    return (
        <div className={big ? "sx-share sx-share-big" : "sx-share"}>
            {qr ? <img src={qr} alt="QR code for the exercise link" className="sx-qr" /> : <div className="sx-qr" aria-hidden />}
            <div className="sx-share-body">
                <label htmlFor={`sx-link-${token}`} className="mk-label">Link</label>
                <input id={`sx-link-${token}`} className="in mk-link" readOnly value={exerciseLinkLabel(token)} onFocus={e => e.currentTarget.select()} />
                <div className="mk-row">
                    <button type="button" className="btn btn2" onClick={() => void copy()}>
                        {copied ? <><Check size={18} strokeWidth={2} aria-hidden /> Copied</> : <><Copy size={18} strokeWidth={2} aria-hidden /> Copy link</>}
                    </button>
                    <a className="btn" href={whatsapp} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>
                </div>
                <div className="mk-row">
                    {canShare && <button type="button" className="btn btn2" onClick={() => void share()}><Share2 size={18} strokeWidth={2} aria-hidden /> Share</button>}
                    {qr && <a className="btn btn2" href={qr} download="rehab360-exercises-qr.png"><Download size={18} strokeWidth={2} aria-hidden /> Download QR</a>}
                </div>
            </div>
        </div>
    );
}
