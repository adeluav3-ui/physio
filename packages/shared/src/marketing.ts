import { z } from "zod";

/** Specialist marketing (booking link, QR code, flyer builder). */

/** A visitor who lands on a specialist's link is attributed to them for this many days. */
export const REFERRAL_ATTRIBUTION_DAYS = 30;

/** Generated flyer images are kept this long, then regenerated on demand. */
export const FLYER_RETENTION_DAYS = 30;

/** Name of the first-party cookie that carries the attribution ("<physioId>.<issuedAtMs>"). */
export const REFERRAL_COOKIE = "r360_ref";

/** Header the web proxy uses to pass the attribution cookie to the API. */
export const REFERRAL_HEADER = "x-rehab360-ref";

/**
 * Paths a slug may never take: every top-level route of the web app, files in
 * /public, and words that could be mistaken for the platform itself.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
    // App routes and public folders
    "admin", "api", "app", "auth", "launch", "legal", "pro", "professionals", "services",
    "brand", "exercise-data", "icons", "manifest", "splash", "robots", "sitemap", "opengraph-image",
    "favicon", "static", "_next", "public", "assets", "images", "img", "fonts", "files", "uploads",
    // Account and product words
    "login", "logout", "signin", "signup", "register", "account", "settings", "profile", "dashboard",
    "book", "booking", "bookings", "pay", "payment", "payments", "wallet", "checkout",
    "help", "support", "contact", "about", "faq", "blog", "news", "careers", "jobs", "press",
    "terms", "privacy", "policy", "pilot", "waitlist", "marketing", "flyer", "flyers", "qr",
    "patient", "patients", "physio", "physios", "specialist", "specialists", "doctor", "doctors",
    "rehab", "rehab360", "official", "team", "staff", "mrtb", "nhs", "www", "mail", "email",
]);

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

export const slugSchema = z.string().trim().toLowerCase()
    .regex(SLUG_PATTERN, "Use 3–40 lowercase letters, numbers or hyphens, starting and ending with a letter or number.")
    .refine(s => !s.includes("--"), "Do not use two hyphens in a row.")
    .refine(s => !RESERVED_SLUGS.has(s), "That link is reserved. Please choose another.");

/** "Dr. Ife Adebayo" → "dr-ife-adebayo" (falls back to "specialist" when nothing is left). */
export function slugFromName(name: string): string {
    const base = name
        .normalize("NFKD").replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 36)
        .replace(/-+$/g, "");
    return base.length >= 3 ? base : `specialist-${base}`.replace(/-+$/, "");
}

/**
 * The only headlines a flyer may carry. No free text: this keeps every flyer
 * accurate and avoids claims such as "best" or "guaranteed cure".
 */
export const FLYER_HEADLINES = [
    "Book me online on Rehab360",
    "See me online by video, audio or chat",
    "Online rehabilitation sessions with me",
    "Book your online session with me",
] as const;
export type FlyerHeadline = (typeof FLYER_HEADLINES)[number];

export const FLYER_SIZES = {
    SQUARE: { label: "Square", width: 1080, height: 1080 },
    STORY: { label: "Story", width: 1080, height: 1920 },
    // A5 at 300 dpi: 148 × 210 mm.
    A5: { label: "A5 print", width: 1748, height: 2480 },
} as const;
export type FlyerSize = keyof typeof FLYER_SIZES;

export const FLYER_TEMPLATES = ["NAVY", "WHITE", "GREEN"] as const;
export type FlyerTemplate = (typeof FLYER_TEMPLATES)[number];

export const flyerOptionsSchema = z.object({
    services: z.boolean(),
    sessionTypes: z.boolean(),
    price: z.boolean(),
    languages: z.boolean(),
});
export type FlyerOptions = z.infer<typeof flyerOptionsSchema>;

export const flyerRequestSchema = z.object({
    size: z.enum(["SQUARE", "STORY", "A5"]),
    template: z.enum(FLYER_TEMPLATES),
    headline: z.enum(FLYER_HEADLINES),
    options: flyerOptionsSchema,
});
export type FlyerRequest = z.infer<typeof flyerRequestSchema>;

/** Parses the attribution cookie value; null when malformed or older than the window. */
export function parseReferral(value: string | null | undefined, now = Date.now()): { physioId: string; at: number } | null {
    if (!value) return null;
    const dot = value.lastIndexOf(".");
    if (dot <= 0) return null;
    const physioId = value.slice(0, dot);
    const at = Number(value.slice(dot + 1));
    if (!/^[0-9a-f-]{36}$/i.test(physioId) || !Number.isFinite(at)) return null;
    if (at > now + 60_000 || now - at > REFERRAL_ATTRIBUTION_DAYS * 86_400_000) return null;
    return { physioId, at };
}

/** "Adaeze Okafor" → "Adaeze O." (no more than that is ever shown to the specialist). */
export function firstNameInitial(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "Patient";
    const first = parts[0]!;
    const last = parts.length > 1 ? parts[parts.length - 1]! : "";
    return last ? `${first} ${last.charAt(0).toUpperCase()}.` : first;
}
