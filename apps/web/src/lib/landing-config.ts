// Which audience the landing page emphasises. This changes emphasis only (button
// styles, the announcement bar and the order of sections), never the content, so
// the page search engines index is the same in every mode.
//
//   "specialists": pilot is recruiting specialists (Founding Specialist section moves
//                   up, specialist card gets the main button, bar invites applications)
//   "patients":    patient recruitment (patient card gets the main button, bar invites
//                   booking, original section order)
//   "balanced":    both cards equal, no announcement bar, original section order
//
// Admins change it on the Pilot page (Admin → Pilot → Landing page focus). It is stored
// in the database and read by getLandingFocus(); DEFAULT_LANDING_FOCUS is only the
// fallback when nothing is stored or the API cannot be reached.
import { DEFAULT_LANDING_FOCUS, isLandingFocus, type LandingFocus } from "@physio/shared";

export { DEFAULT_LANDING_FOCUS, type LandingFocus };

/** Cache tag: saving the focus in admin revalidates every page that read it. */
export const LANDING_FOCUS_TAG = "landing-focus";

const API_URL = process.env.API_URL ?? "http://localhost:4000";

/** The stored focus. Cached (and re-checked at least every minute); never throws. */
export async function getLandingFocus(): Promise<LandingFocus> {
    try {
        const res = await fetch(`${API_URL}/api/site/landing`, {
            next: { revalidate: 60, tags: [LANDING_FOCUS_TAG] },
            signal: AbortSignal.timeout(5_000),
        });
        if (!res.ok) return DEFAULT_LANDING_FOCUS;
        const data: unknown = await res.json();
        const focus = (data as { focus?: unknown } | null)?.focus;
        return isLandingFocus(focus) ? focus : DEFAULT_LANDING_FOCUS;
    } catch {
        return DEFAULT_LANDING_FOCUS;
    }
}
