import { notFound } from "next/navigation";
import { SERVICES, serviceBySlug } from "@/lib/services";
import { OG_SIZE, renderOgImage } from "@/lib/og-image";

// Share preview for each service page, so a shared link says which service it is.
export const runtime = "nodejs";
export const alt = "A Rehab360 service";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
    return SERVICES.map(s => ({ slug: s.slug }));
}

export default async function ServiceOgImage({ params }: { params: Promise<{ slug: string }> }) {
    const s = serviceBySlug((await params).slug);
    if (!s) notFound();
    return renderOgImage({
        title: s.headline,
        subtitle: `Licensed, verified ${s.specialists} on Rehab360.`,
        chips: ["Video, audio or chat", "Verified specialists", "Nigeria"],
    });
}
