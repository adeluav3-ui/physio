"use client";

import { useEffect, useState } from "react";

/** From GET /booking/quote: the live rates (pilot or standard) and the total book() charges. */
export type BookingQuote = {
    pilot: boolean;
    baseKobo: number;
    serviceFeeBps: number;
    serviceFeeKobo: number;
    videoAddonKobo: number;
    totalKobo: number;
};

export function useBookingQuote(type: "ASSESSMENT" | "FOLLOW_UP") {
    const [quote, setQuote] = useState<BookingQuote | null>(null);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        let live = true;
        fetch(`/api/proxy/booking/quote?type=${type}`)
            .then(r => (r.ok ? r.json() : Promise.reject()))
            .then((q: BookingQuote) => { if (live) setQuote(q); })
            .catch(() => { if (live) setFailed(true); });
        return () => { live = false; };
    }, [type]);
    return { quote, failed };
}

/** "₦10,000" from kobo, or a dash while the quote loads. */
export function koboLabel(kobo: number | null | undefined) {
    return kobo === null || kobo === undefined ? "—" : `₦${(kobo / 100).toLocaleString("en-NG")}`;
}
