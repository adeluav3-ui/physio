/* eslint-disable @next/next/no-img-element -- Satori renders plain <img>, not next/image. */
import { FLYER_SIZES, type FlyerOptions, type FlyerSize, type FlyerTemplate } from "@physio/shared";

/** Content allowed on a flyer: verified profile fields, the current price and the link. */
export type FlyerContent = {
    name: string;
    role: string;
    services: string[];
    modes: string[];
    languages: string[];
    price: string;
    linkLabel: string;
    photoSrc: string | null;
    qrSrc: string;
    logoSrc: string;
};

/** Colours are the app's tokens (tokens.css); flyers add none of their own. */
const THEMES: Record<FlyerTemplate, { bg: string; text: string; muted: string; accent: string; link: string; chipBg: string; chipText: string; ring: string; avatarBg: string; badgeBg: string; badgeText: string }> = {
    NAVY: { bg: "#022449", text: "#ffffff", muted: "#c9d9ec", accent: "#4eb91e", link: "#4eb91e", chipBg: "#1b3a5c", chipText: "#ffffff", ring: "#4eb91e", avatarBg: "#07506b", badgeBg: "#4eb91e", badgeText: "#022449" },
    WHITE: { bg: "#ffffff", text: "#022449", muted: "#4f6478", accent: "#1b7d0e", link: "#1b7d0e", chipBg: "#e3f1f6", chipText: "#07506b", ring: "#4eb91e", avatarBg: "#022449", badgeBg: "#e6f4e1", badgeText: "#0f5a08" },
    GREEN: { bg: "#e6f4e1", text: "#022449", muted: "#4f6478", accent: "#1b7d0e", link: "#0f5a08", chipBg: "#ffffff", chipText: "#022449", ring: "#1b7d0e", avatarBg: "#022449", badgeBg: "#1b7d0e", badgeText: "#ffffff" },
};

function initials(name: string) {
    return name.split(/\s+/).map(w => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
}

export function FlyerArt({ c, size, template, headline, options }: {
    c: FlyerContent;
    size: FlyerSize;
    template: FlyerTemplate;
    headline: string;
    options: FlyerOptions;
}) {
    const { width, height } = FLYER_SIZES[size];
    const t = THEMES[template];
    const tall = size !== "SQUARE";
    // Scale to fit both edges: A5 is wider than a story, so width alone would overflow its height.
    const u = Math.min(width / 1080, height / (tall ? 1920 : 1080));
    const pad = 72 * u;
    const avatar = (tall ? 380 : 300) * u;
    const services = options.services ? c.services.slice(0, tall ? 6 : 4) : [];

    const Avatar = (
        <div style={{
            width: avatar, height: avatar, borderRadius: avatar, border: `${10 * u}px solid ${t.ring}`, background: t.avatarBg,
            display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0,
            color: "#ffffff", fontSize: avatar * 0.32, fontWeight: 700,
        }}>
            {c.photoSrc
                ? <img src={c.photoSrc} width={avatar} height={avatar} style={{ width: avatar, height: avatar, objectFit: "cover" }} alt="" />
                : initials(c.name)}
        </div>
    );

    const NameBlock = (
        <div style={{ display: "flex", flexDirection: "column", alignItems: tall ? "center" : "flex-start", textAlign: tall ? "center" : "left", minWidth: 0, ...(tall ? {} : { flex: 1 }) }}>
            <div style={{ fontSize: (tall ? 84 : 64) * u, fontWeight: 700, lineHeight: 1.1, color: t.text }}>{c.name}</div>
            <div style={{ fontSize: (tall ? 40 : 34) * u, fontWeight: 600, color: t.muted, marginTop: 10 * u }}>{c.role}</div>
            {options.sessionTypes && c.modes.length > 0 && (
                <div style={{ display: "flex", gap: 22 * u, marginTop: 14 * u, fontSize: (tall ? 34 : 28) * u, fontWeight: 600, color: t.muted }}>
                    {c.modes.map(m => (
                        <div key={m} style={{ display: "flex", alignItems: "center", gap: 8 * u }}>
                            <div style={{ width: 12 * u, height: 12 * u, borderRadius: 12 * u, background: t.accent }} />
                            {m}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );

    return (
        <div style={{ width, height, display: "flex", flexDirection: "column", background: t.bg, color: t.text, fontFamily: "Figtree" }}>
            <div style={{ height: 14 * u, width: "100%", display: "flex", backgroundImage: "linear-gradient(90deg, #4eb91e 0%, #0eaf90 50%, #076889 100%)" }} />
            <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: pad, paddingTop: 48 * u }}>
                {/* Logo and verified badge */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", background: "#ffffff", borderRadius: 18 * u, padding: `${12 * u}px ${18 * u}px` }}>
                        <img src={c.logoSrc} height={56 * u} width={56 * u * (720 / 142)} style={{ height: 56 * u, width: 56 * u * (720 / 142) }} alt="" />
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 * u, background: t.badgeBg, color: t.badgeText, borderRadius: 999, padding: `${12 * u}px ${24 * u}px`, fontSize: 28 * u, fontWeight: 700 }}>
                        <svg width={28 * u} height={28 * u} viewBox="0 0 24 24" fill="none" stroke={t.badgeText} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
                        Verified specialist
                    </div>
                </div>

                {/* Photo, name, role, modes */}
                <div style={{ display: "flex", flexDirection: tall ? "column" : "row", alignItems: "center", gap: (tall ? 40 : 44) * u, marginTop: (tall ? 96 : 64) * u }}>
                    {Avatar}
                    {NameBlock}
                </div>

                {/* Approved headline */}
                <div style={{ display: "flex", justifyContent: tall ? "center" : "flex-start", textAlign: tall ? "center" : "left", marginTop: (tall ? 88 : 56) * u, fontSize: (tall ? 76 : 62) * u, fontWeight: 700, lineHeight: 1.15, color: t.text }}>
                    {headline}
                </div>

                {services.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: tall ? "center" : "flex-start", gap: 14 * u, marginTop: 36 * u }}>
                        {services.map(s => (
                            <div key={s} style={{ display: "flex", background: t.chipBg, color: t.chipText, borderRadius: 999, padding: `${10 * u}px ${24 * u}px`, fontSize: (tall ? 32 : 28) * u, fontWeight: 600 }}>{s}</div>
                        ))}
                    </div>
                )}

                {options.languages && c.languages.length > 0 && (
                    <div style={{ display: "flex", justifyContent: tall ? "center" : "flex-start", marginTop: 26 * u, fontSize: (tall ? 32 : 28) * u, color: t.muted, fontWeight: 600 }}>
                        Speaks {c.languages.join(", ")}
                    </div>
                )}

                <div style={{ flex: 1, display: "flex" }} />

                {/* Price, link and QR */}
                <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 32 * u }}>
                    <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                        {options.price && (
                            <div style={{ display: "flex", flexDirection: "column" }}>
                                <div style={{ fontSize: (tall ? 34 : 28) * u, fontWeight: 600, color: t.muted }}>First consultation</div>
                                <div style={{ fontSize: (tall ? 84 : 66) * u, fontWeight: 700, color: t.text, lineHeight: 1.1 }}>{c.price}</div>
                            </div>
                        )}
                        <div style={{ fontSize: (tall ? 40 : 34) * u, fontWeight: 700, color: t.link, marginTop: 14 * u }}>{c.linkLabel}</div>
                        {tall && <div style={{ fontSize: 30 * u, color: t.muted, marginTop: 10 * u }}>Scan the code or visit the link to book online.</div>}
                    </div>
                    <div style={{ display: "flex", background: "#ffffff", borderRadius: 18 * u, padding: 14 * u, flexShrink: 0 }}>
                        <img src={c.qrSrc} width={(tall ? 300 : 200) * u} height={(tall ? 300 : 200) * u} alt="" />
                    </div>
                </div>
            </div>
        </div>
    );
}
