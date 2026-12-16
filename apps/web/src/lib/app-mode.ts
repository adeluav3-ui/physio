// The installed app (home-screen web app) never shows the website's landing page:
// it opens on /launch, and signing out goes to the log-in page.

/** Where each kind of account lands after logging in or opening the app. */
export function homeFor(role: string | undefined): string {
    if (role === "PHYSIO") return "/pro";
    if (role === "ADMIN") return "/admin";
    return "/app";
}

/** True when running as the installed app rather than in a browser tab. */
export function isInstalledApp(): boolean {
    if (typeof window === "undefined") return false;
    return window.matchMedia?.("(display-mode: standalone)").matches
        || window.matchMedia?.("(display-mode: fullscreen)").matches
        || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** Where signing out goes: the log-in page, never the landing page. */
export const SIGNED_OUT_PATH = "/auth/login";
