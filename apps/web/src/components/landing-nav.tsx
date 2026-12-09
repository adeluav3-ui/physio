import type { LandingFocus } from "@physio/shared";
import { getLandingFocus } from "@/lib/landing-config";
import LandingNavClient from "./landing-nav-client";

/**
 * Public site header. The mobile menu's main button follows the landing focus
 * set in admin; pass `focus` when the page has already read it.
 */
export default async function LandingNav({ focus }: { focus?: LandingFocus }) {
    return <LandingNavClient focus={focus ?? (await getLandingFocus())} />;
}
