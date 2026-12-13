import type { Metadata } from "next";
import { ExerciseLinkView } from "./view";

// A private link for one person: never indexed, and the token is not sent on as a referrer.
export const metadata: Metadata = {
    title: "Your exercises",
    robots: { index: false, follow: false, nocache: true },
    referrer: "no-referrer",
};

export default async function ExerciseLinkPage({ params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    return <ExerciseLinkView token={token} />;
}
