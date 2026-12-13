import { EXERCISE_LINK_PATH } from "@physio/shared";
import { SITE_URL } from "./site";

export type LinkState = "ACTIVE" | "ENDED" | "OFF";

/** The public link for a token, on the site the specialist is using. */
export function exerciseLinkUrl(token: string): string {
    const origin = typeof window !== "undefined" ? window.location.origin : SITE_URL;
    return `${origin}${EXERCISE_LINK_PATH}/${token}`;
}

/** "rehab360.com.ng/ex/…" for display. */
export function exerciseLinkLabel(token: string): string {
    return exerciseLinkUrl(token).replace(/^https?:\/\//, "");
}

export const LINK_STATE: Record<LinkState, { label: string; tone: "ok" | "neutral" | "warn" }> = {
    ACTIVE: { label: "Active", tone: "ok" },
    ENDED: { label: "Ended", tone: "neutral" },
    OFF: { label: "Switched off", tone: "warn" },
};

export function fmtDay(iso: string, withWeekday = false): string {
    return new Date(iso).toLocaleDateString("en-GB", {
        ...(withWeekday ? { weekday: "short" as const } : {}), day: "numeric", month: "short", timeZone: "Africa/Lagos",
    });
}

/** "today", "yesterday", "3 days ago" or a date. */
export function ago(iso: string, now = new Date()): string {
    const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
    const a = new Date(`${day(new Date(iso))}T00:00:00Z`).getTime();
    const b = new Date(`${day(now)}T00:00:00Z`).getTime();
    const n = Math.round((b - a) / 86400000);
    if (n <= 0) return "today";
    if (n === 1) return "yesterday";
    if (n < 7) return `${n} days ago`;
    return fmtDay(iso);
}

export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
    const r = await fetch(`/api/proxy/${path}`, { credentials: "include", ...init });
    const b = await r.json().catch(() => ({}));
    if (!r.ok) {
        throw Object.assign(new Error((b as { message?: string }).message ?? "Something went wrong. Please try again."), {
            code: (b as { code?: string }).code, status: r.status,
        });
    }
    return b as T;
}
