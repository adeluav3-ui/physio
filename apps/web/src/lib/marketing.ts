import { FIRST_CONSULT_PRICE_KOBO } from "@physio/shared";
import { SITE_URL } from "@/lib/site";

/**
 * Booking links, QR codes and flyers stay hidden until this is "true".
 * While off: the Marketing tab shows "Coming soon", public /<slug> pages 404,
 * and the flyer and link-visit endpoints refuse requests.
 */
export const MARKETING_LIVE = process.env.NEXT_PUBLIC_MARKETING_LIVE === "true";

export const ROLE_LABELS: Record<string, string> = {
    PHYSIOTHERAPY: "Physiotherapist",
    OCCUPATIONAL_THERAPY: "Occupational therapist",
    SPEECH_THERAPY: "Speech and language therapist",
    PROSTHETICS: "Prosthetist",
    ORTHOTICS: "Orthotist",
};

export const MODE_LABELS: Record<string, string> = { VIDEO: "Video", AUDIO: "Audio", CHAT: "Chat", HOME: "Home visit" };

/** Online modes only: flyers and links never advertise in-person visits. */
export function onlineModes(types: string[]): string[] {
    const set = new Set(types.map(t => t.toUpperCase()));
    return ["VIDEO", "AUDIO", "CHAT"].filter(m => set.has(m)).map(m => MODE_LABELS[m]!);
}

export function naira(kobo: number): string {
    return `₦${(kobo / 100).toLocaleString("en-NG")}`;
}

/** A specialist's public booking link (the same site address as everywhere else). */
export function bookingLink(slug: string): string {
    return `${SITE_URL}/${slug}`;
}

/** "rehab360.com.ng/dr-ife" for display. */
export function bookingLinkLabel(slug: string): string {
    return bookingLink(slug).replace(/^https?:\/\//, "");
}

export const FIRST_CONSULT_PRICE = naira(FIRST_CONSULT_PRICE_KOBO);
