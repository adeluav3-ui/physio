/**
 * Landing page focus: which audience the public home page leads with.
 * It changes emphasis only (section order, announcement bar, which button is
 * filled), never the page's text, headings or links.
 *
 * Admins set it on the Pilot page; it is stored in pilot_settings.landingFocus.
 */
export const LANDING_FOCUS_VALUES = ["specialists", "patients", "balanced"] as const;
export type LandingFocus = (typeof LANDING_FOCUS_VALUES)[number];

/** Used when nothing is stored yet or the API cannot be reached. */
export const DEFAULT_LANDING_FOCUS: LandingFocus = "specialists";

export function isLandingFocus(v: unknown): v is LandingFocus {
    return typeof v === "string" && (LANDING_FOCUS_VALUES as readonly string[]).includes(v);
}
