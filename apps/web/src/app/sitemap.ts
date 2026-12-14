import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { SERVICES } from "@/lib/services";
import { fetchPublicPros } from "@/lib/public-api";

export const revalidate = 3600;

// Search engines only trust lastModified when it is accurate, so it is given
// only where we know when a page really changed (specialist profiles), not
// stamped with today's date on every page. Google ignores changeFrequency and
// priority; they are kept as hints for Bing.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const pages: MetadataRoute.Sitemap = [
        { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
        { url: `${SITE_URL}/services`, changeFrequency: "monthly", priority: 0.9 },
        ...SERVICES.map(s => ({ url: `${SITE_URL}/services/${s.slug}`, changeFrequency: "monthly" as const, priority: 0.9 })),
        { url: `${SITE_URL}/professionals`, changeFrequency: "daily", priority: 0.8 },
        { url: `${SITE_URL}/auth/signup`, changeFrequency: "yearly", priority: 0.5 },
        { url: `${SITE_URL}/legal/privacy`, changeFrequency: "yearly", priority: 0.2 },
        { url: `${SITE_URL}/legal/terms`, changeFrequency: "yearly", priority: 0.2 },
        { url: `${SITE_URL}/legal/pilot-agreement`, changeFrequency: "yearly", priority: 0.2 },
    ];
    // Every verified specialist's profile: the one address each specialist has in search.
    // Booking links (/<name>) point search engines here with a canonical link.
    const pros = await fetchPublicPros();
    for (const p of pros) {
        pages.push({
            url: `${SITE_URL}/professionals/${p.userId}`,
            ...(p.updatedAt && { lastModified: new Date(p.updatedAt) }),
            changeFrequency: "weekly",
            priority: 0.7,
        });
    }
    return pages;
}
