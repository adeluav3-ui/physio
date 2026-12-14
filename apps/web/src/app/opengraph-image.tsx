import { OG_SIZE, renderOgImage } from "@/lib/og-image";

// Share preview for every public page that doesn't set its own.
export const runtime = "nodejs";
export const alt = "Rehab360: online physiotherapy and rehabilitation in Nigeria";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OgImage() {
    return renderOgImage({
        title: "Rehabilitation care, online.",
        subtitle: "Licensed physiotherapists, occupational and speech therapists, prosthetists and orthotists in Nigeria.",
        chips: ["Video, audio or chat", "Verified specialists", "Exercise plan at home"],
    });
}
