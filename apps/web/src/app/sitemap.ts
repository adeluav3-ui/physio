import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { SERVICES } from "@/lib/services";
import { fetchPublicPros } from "@/lib/public-api";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const now = new Date();
    const pages: MetadataRoute.Sitemap = [
        { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
        { url: `${SITE_URL}/services`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
        ...SERVICES.map(s => ({ url: `${SITE_URL}/services/${s.slug}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.9 })),
        { url: `${SITE_URL}/professionals`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
        { url: `${SITE_URL}/auth/signup`, lastModified: now, changeFrequency: "yearly", priority: 0.5 },
        { url: `${SITE_URL}/legal/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
        { url: `${SITE_URL}/legal/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
        { url: `${SITE_URL}/legal/pilot-agreement`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    ];
    // Every verified specialist's public profile.
    const pros = await fetchPublicPros();
    for (const p of pros) {
        pages.push({ url: `${SITE_URL}/professionals/${p.userId}`, lastModified: now, changeFrequency: "weekly", priority: 0.7 });
    }
    return pages;
}
