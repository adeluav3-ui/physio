// Which audience the landing page emphasises. This changes emphasis only (button
// styles, the announcement bar and the order of sections), never the content, so
// the page search engines index is the same in every mode.
//
//   "specialists": pilot is recruiting specialists (Founding Specialist section moves
//                   up, specialist card gets the main button, bar invites applications)
//   "patients":    patient recruitment (patient card gets the main button, bar invites
//                   booking, original section order)
//   "balanced":    both cards equal, no announcement bar, original section order
export type LandingFocus = "specialists" | "patients" | "balanced";
export const LANDING_FOCUS: LandingFocus = "specialists"; // current phase: pilot recruiting specialists
