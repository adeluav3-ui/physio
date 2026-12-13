import type { Metadata } from "next";
import { ExerciseLinkView } from "./view";

// A private link for one person: never indexed. Other sites get only our origin as the referrer,
// never the token (YouTube embeds need a referrer to play).
export const metadata: Metadata = {
    title: "Your exercises",
    robots: { index: false, follow: false, nocache: true },
    referrer: "strict-origin-when-cross-origin",
};

export default async function ExerciseLinkPage({ params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    return <ExerciseLinkView token={token} />;
}
