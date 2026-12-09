import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Share preview (WhatsApp, Facebook, LinkedIn, X) for every public page that
// doesn't set its own.
export const runtime = "nodejs";
export const alt = "Rehab360: online physiotherapy and rehabilitation in Nigeria";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage() {
    const logo = await readFile(join(process.cwd(), "public/brand/logo-horizontal-web.png"));
    const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;
    return new ImageResponse(
        (
            <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#f4f8fb", fontFamily: "sans-serif" }}>
                <div style={{ display: "flex", height: 14, width: "100%", background: "linear-gradient(90deg, #1b7d0e, #0b7a8a, #022449)" }} />
                <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "60px 72px" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={logoSrc} alt="" height={92} style={{ height: 92, objectFit: "contain", alignSelf: "flex-start" }} />
                    <div style={{ display: "flex", flexDirection: "column" }}>
                        <div style={{ display: "flex", fontSize: 66, fontWeight: 700, color: "#022449", lineHeight: 1.1, letterSpacing: "-0.02em" }}>
                            Rehabilitation care, online.
                        </div>
                        <div style={{ display: "flex", fontSize: 34, color: "#4f6478", marginTop: 20, lineHeight: 1.35 }}>
                            Licensed physiotherapists, occupational and speech therapists, prosthetists and orthotists in Nigeria.
                        </div>
                    </div>
                    <div style={{ display: "flex", gap: 16 }}>
                        {["Video, audio or chat", "Verified specialists", "Exercise plan at home"].map(t => (
                            <div key={t} style={{ display: "flex", padding: "10px 22px", borderRadius: 999, background: "#e3f4e8", color: "#1d5c34", fontSize: 26, fontWeight: 600 }}>{t}</div>
                        ))}
                    </div>
                </div>
            </div>
        ),
        size,
    );
}
