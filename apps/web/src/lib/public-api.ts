// Fetch public data (no login cookie) for pages search engines crawl. Cached for a
// few minutes so public pages stay fast and can be served statically.
const API_URL = process.env.API_URL ?? "http://localhost:4000";

export type PublicPro = {
    userId: string;
    discipline: string;
    specialties: string[];
    bio: string;
    serviceArea: string;
    verified: boolean;
    languages: string[];
    yearsOfExperience: number | null;
    /** ISO date the public profile last changed (older API versions omit it). */
    updatedAt?: string;
    user: { id: string; name: string };
};

export async function fetchPublicPros(discipline?: string): Promise<PublicPro[]> {
    try {
        const q = discipline ? `?discipline=${encodeURIComponent(discipline)}` : "";
        const res = await fetch(`${API_URL}/api/physios${q}`, {
            next: { revalidate: 600 },
            signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? data : [];
    } catch {
        return [];
    }
}
