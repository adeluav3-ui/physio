"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { hasAnimation, youTubeEmbedUrl, youTubeId, youTubeThumbUrl, youTubeWatchUrl } from "@physio/shared";

const ExerciseViewer = dynamic(() => import("@/components/exercise-viewer"), { ssr: false });

const F = "'Figtree', system-ui, sans-serif";
const YT_ORIGIN = "https://www.youtube-nocookie.com";
const GREEN = "#1b7d0e";
const NAVY = "#022449";

// YouTube player states (IFrame API)
const PLAYING = 1;
const BUFFERING = 3;

/**
 * Embedded YouTube player, driven through YouTube's IFrame API by postMessage.
 *
 * The player loads as soon as this renders (even while hidden), so when it is
 * shown with `active` it starts playing at once instead of loading first. Only
 * the player loads up front; the video itself streams once it plays.
 * If the browser blocks autoplay with sound (common on iPhones), it plays muted
 * and says how to turn the sound on, rather than appearing to do nothing.
 */
export function YouTubePlayer({ videoId, title, active, autoplay = false, aspect = "1 / 1" }: {
    videoId: string;
    title: string;
    /** true: play now; false: pause; undefined: just load and wait for the user. */
    active?: boolean | undefined;
    /** Start playing as soon as it loads (use when it is mounted by a tap). */
    autoplay?: boolean;
    /** Player shape, e.g. "4 / 3" to fit a library card. */
    aspect?: string;
}) {
    const frameRef = useRef<HTMLIFrameElement>(null);
    const [ready, setReady] = useState(false);
    const [mutedFallback, setMutedFallback] = useState(false);
    const stateRef = useRef<number>(-1);
    const gotStateRef = useRef(false); // true once the player reports its state
    const wantPlayRef = useRef(false);
    const readyRef = useRef(false);
    useEffect(() => { readyRef.current = ready; }, [ready]);

    const send = useCallback((func: string, args: unknown[] = []) => {
        frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), YT_ORIGIN);
    }, []);

    // Listen to the player: it reports readiness and its play state.
    useEffect(() => {
        function onMessage(e: MessageEvent) {
            if (e.origin !== YT_ORIGIN || e.source !== frameRef.current?.contentWindow) return;
            let data: { event?: string; info?: { playerState?: number } | number } | null = null;
            try { data = typeof e.data === "string" ? JSON.parse(e.data) : e.data; } catch { return; }
            if (!data) return;
            if (data.event === "onReady" || data.event === "initialDelivery") setReady(true);
            const state = typeof data.info === "object" ? data.info?.playerState : data.event === "onStateChange" ? (data.info as number) : undefined;
            if (typeof state === "number") {
                stateRef.current = state;
                gotStateRef.current = true;
                setReady(true);
            }
        }
        window.addEventListener("message", onMessage);
        return () => window.removeEventListener("message", onMessage);
    }, []);

    // Ask the player to report events (it needs this before it sends anything).
    // If it never answers, carry on after a few seconds: commands still reach it.
    const startListening = useCallback(() => {
        let tries = 0;
        const ping = () => {
            frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: videoId, channel: "widget" }), YT_ORIGIN);
            if (++tries < 12 && !readyRef.current) setTimeout(ping, 250);
        };
        ping();
        setTimeout(() => setReady(true), 3000);
    }, [videoId]);

    // Play or pause when the viewer switches to or away from the video.
    useEffect(() => {
        if (active === undefined) return;
        wantPlayRef.current = active;
        if (!active) { send("pauseVideo"); return; }
        if (!ready) return; // played as soon as it is ready (below)
        send("playVideo");
        // If sound-on autoplay is blocked, the state never reaches playing: retry muted.
        const t = setTimeout(() => {
            if (wantPlayRef.current && gotStateRef.current && stateRef.current !== PLAYING && stateRef.current !== BUFFERING) {
                send("mute");
                send("playVideo");
                setMutedFallback(true);
            }
        }, 1500);
        return () => clearTimeout(t);
    }, [active, ready, send]);

    return (
        // Taps on the player stay inside it (it may sit in a tappable card).
        <div style={{ maxWidth: 440, width: "100%" }} onClick={e => e.stopPropagation()}>
            <div style={{ position: "relative", width: "100%", aspectRatio: aspect, maxHeight: "70vh", background: "#000", borderRadius: 12, overflow: "hidden" }}>
                <iframe
                    ref={frameRef}
                    src={`${youTubeEmbedUrl(videoId, autoplay)}&enablejsapi=1${typeof window !== "undefined" ? `&origin=${encodeURIComponent(window.location.origin)}` : ""}`}
                    title={`${title}: video`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    // YouTube refuses to play embeds without a referrer: send our origin only.
                    referrerPolicy="strict-origin-when-cross-origin"
                    onLoad={startListening}
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, display: "block" }}
                />
                {!ready && (
                    <div aria-hidden="true" style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, color: "#fff", font: `500 14px ${F}`, pointerEvents: "none" }}>
                        <span className="yt-spin" style={{ width: 28, height: 28, borderRadius: "50%", border: "3px solid rgba(255,255,255,.25)", borderTopColor: "#fff" }} />
                        Loading video…
                    </div>
                )}
            </div>
            {mutedFallback && (
                <p role="status" style={{ margin: "8px 0 0", font: `500 13px ${F}`, color: "#7a4f00", background: "#fdf1d8", padding: "6px 10px", borderRadius: 8 }}>
                    Playing without sound. Tap the speaker icon on the video to turn sound on.
                </p>
            )}
            <a href={youTubeWatchUrl(videoId)} target="_blank" rel="noopener noreferrer"
                style={{ display: "inline-block", marginTop: 6, font: `500 13px ${F}`, color: "#076889" }}>
                Open in YouTube ↗
            </a>
            <style>{`@keyframes yt-spin{to{transform:rotate(360deg)}}.yt-spin{animation:yt-spin .8s linear infinite}`}</style>
        </div>
    );
}

type Tab = "animation" | "video";

export interface ExerciseMediaProps {
    name: string;
    poseKey?: string | null | undefined;
    poseData?: unknown;
    /** Stored YouTube video ID (a YouTube link also works). */
    videoUrl?: string | null | undefined;
    /** Which to show first when both exist. "video" also starts playing. Defaults to the animation. */
    initial?: Tab;
    /** Shown when the exercise has neither an animation nor a video. */
    fallback?: ReactNode;
    /**
     * For lists of many exercises (library cards): load the YouTube player only when
     * "Watch video" is tapped, then play it at once. Uses a 4:3 shape to fit a card.
     */
    lazyVideo?: boolean;
}

const ICON_FIGURE = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="4.5" r="2" /><path d="M12 7v7" /><path d="M7 10l5-2 5 2" /><path d="M9 21l3-7 3 7" />
    </svg>
);
const ICON_PLAY = (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="1" y="4" width="22" height="16" rx="5" fill="#e62117" /><path d="M10 8.5v7l6-3.5z" fill="#fff" />
    </svg>
);

/**
 * How an exercise is shown everywhere in the app: its animation and/or its YouTube
 * video. When both exist, a clear "Animation | Watch video" switch sits on top;
 * tapping "Watch video" switches and starts the video straight away.
 */
export default function ExerciseMedia({ name, poseKey, poseData, videoUrl, initial = "animation", fallback = null, lazyVideo = false }: ExerciseMediaProps) {
    const videoId = youTubeId(videoUrl);
    // A key with no animation behind it shows the fallback, not an endless "Loading animation".
    const hasAnim = hasAnimation({ poseKey, poseData });
    const both = hasAnim && !!videoId;
    const [tab, setTab] = useState<Tab>(both ? initial : hasAnim ? "animation" : "video");
    // Play as soon as the user picks the video (or opened straight onto it).
    const [played, setPlayed] = useState(both && initial === "video");

    // Legacy: a non-YouTube web address (e.g. an image) stored before videos were YouTube-only.
    const legacyImage = !videoId && videoUrl && /^https?:\/\//.test(videoUrl) ? videoUrl : null;

    if (!hasAnim && !videoId) {
        if (legacyImage) {
            // eslint-disable-next-line @next/next/no-img-element
            return <img src={legacyImage} alt={name} style={{ width: "100%", maxHeight: 260, objectFit: "contain", display: "block", borderRadius: 12 }} />;
        }
        return <>{fallback}</>;
    }

    const aspect = lazyVideo ? "4 / 3" : "1 / 1";

    if (!both) {
        if (hasAnim) return <ExerciseViewer csvId={poseKey!} {...(poseData ? { poseOverride: poseData } : {})} />;
        if (lazyVideo && !played) {
            // Video only, in a card: its preview image with a big play button.
            return (
                <button type="button" aria-label={`Watch video: ${name}`}
                    onClick={e => { e.stopPropagation(); setPlayed(true); }}
                    style={{ all: "unset", cursor: "pointer", display: "block", position: "relative", width: "100%", aspectRatio: aspect, borderRadius: 12, overflow: "hidden", background: "#000" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={youTubeThumbUrl(videoId!)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", opacity: .85 }} />
                    <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "12px 18px", borderRadius: 99, background: "#fff", color: NAVY, font: `700 15px ${F}`, boxShadow: "0 4px 14px rgba(0,0,0,.3)" }}>
                            {ICON_PLAY} Watch video
                        </span>
                    </span>
                </button>
            );
        }
        return <YouTubePlayer videoId={videoId!} title={name} aspect={aspect} autoplay={lazyVideo} active={lazyVideo ? true : undefined} />;
    }

    const choose = (t: Tab) => { setTab(t); if (t === "video") setPlayed(true); };
    // In lazy mode the player exists only once the video has been chosen.
    const mountPlayer = !lazyVideo || played;

    return (
        <div>
            <div role="tablist" aria-label={`${name}: animation or video`}
                style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, padding: 5, marginBottom: 12, background: "#e8eef4", borderRadius: 14 }}>
                {(["animation", "video"] as const).map(t => {
                    const on = tab === t;
                    return (
                        <button key={t} type="button" role="tab" aria-selected={on} onClick={e => { e.stopPropagation(); choose(t); }}
                            style={{
                                minHeight: 48, padding: "0 12px", borderRadius: 10, cursor: "pointer",
                                border: on ? `2px solid ${t === "video" ? "#e62117" : GREEN}` : "2px solid transparent",
                                background: on ? "#fff" : "transparent", color: on ? NAVY : "#4f6478",
                                boxShadow: on ? "0 2px 6px rgba(2,36,73,.14)" : "none", font: `700 15px ${F}`,
                                display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8,
                                touchAction: "manipulation", WebkitTapHighlightColor: "transparent",
                            }}>
                            {t === "animation" ? ICON_FIGURE : ICON_PLAY}
                            {t === "animation" ? "Animation" : "Watch video"}
                        </button>
                    );
                })}
            </div>
            <div role="tabpanel" style={{ position: "relative" }}>
                {/* Both stay mounted: the animation keeps its place, and the video player
                    loads in the background so "Watch video" plays immediately. */}
                <div style={{ display: tab === "animation" ? "block" : "none" }}>
                    <ExerciseViewer csvId={poseKey!} {...(poseData ? { poseOverride: poseData } : {})} />
                </div>
                <div style={tab === "video"
                    ? { position: "relative" }
                    : { position: "absolute", inset: 0, visibility: "hidden", pointerEvents: "none", overflow: "hidden" }}
                    aria-hidden={tab !== "video"}>
                    {mountPlayer && (
                        <YouTubePlayer videoId={videoId!} title={name} aspect={aspect} autoplay={lazyVideo}
                            active={played ? tab === "video" : undefined} />
                    )}
                </div>
            </div>
        </div>
    );
}

/**
 * "Watch video" button for exercise cards and lists. Renders nothing when the
 * exercise has no YouTube video. Use `onWatch` to open the exercise on its video.
 */
export function WatchVideoButton({ videoUrl, onWatch, compact = false }: {
    videoUrl?: string | null | undefined;
    onWatch: () => void;
    compact?: boolean;
}) {
    if (!youTubeId(videoUrl)) return null;
    return (
        <button type="button" onClick={e => { e.stopPropagation(); onWatch(); }}
            style={{
                display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer",
                minHeight: compact ? 30 : 36, padding: compact ? "0 10px" : "0 12px", borderRadius: 99,
                border: "1px solid #f5c2c0", background: "#fff", color: "#b0160e", font: `700 ${compact ? 12 : 13}px ${F}`,
                boxShadow: "0 1px 3px rgba(2,36,73,.12)", whiteSpace: "nowrap", touchAction: "manipulation",
            }}>
            {ICON_PLAY}
            Watch video
        </button>
    );
}

/** Small non-clickable "Video" label for dense lists: shows that an exercise has a YouTube video. */
export function HasVideoBadge({ videoUrl }: { videoUrl?: string | null | undefined }) {
    if (!youTubeId(videoUrl)) return null;
    return (
        <span title="Has a YouTube video" style={{
            display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 99,
            background: "#fde8e8", color: "#8f1d1d", font: `600 11px ${F}`, whiteSpace: "nowrap",
        }}>
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
            Video
        </span>
    );
}
