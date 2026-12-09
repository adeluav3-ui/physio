"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { youTubeEmbedUrl, youTubeId, youTubeThumbUrl, youTubeWatchUrl } from "@physio/shared";

const ExerciseViewer = dynamic(() => import("@/components/exercise-viewer"), { ssr: false });

const F = "'Figtree', system-ui, sans-serif";

/**
 * YouTube player that costs no data until tapped: shows the video's preview image
 * with a play button, and loads the (privacy-enhanced) player only on tap.
 * The frame suits both vertical Shorts and landscape videos.
 */
export function YouTubePlayer({ videoId, title, autoplay = false }: { videoId: string; title: string; autoplay?: boolean }) {
    const [playing, setPlaying] = useState(autoplay);
    return (
        <div style={{ maxWidth: 440 }}>
            <div style={{ position: "relative", width: "100%", aspectRatio: "1 / 1", maxHeight: "70vh", background: "#000", borderRadius: 12, overflow: "hidden" }}>
                {playing ? (
                    <iframe
                        src={youTubeEmbedUrl(videoId, true)}
                        title={`${title}: video`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, display: "block" }}
                    />
                ) : (
                    <button
                        type="button"
                        onClick={() => setPlaying(true)}
                        aria-label={`Play video: ${title}`}
                        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", padding: 0, border: 0, cursor: "pointer", background: "#000" }}
                    >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={youTubeThumbUrl(videoId)} alt="" loading="lazy"
                            style={{ width: "100%", height: "100%", objectFit: "contain", display: "block", opacity: 0.9 }} />
                        <span aria-hidden="true" style={{
                            position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -50%)",
                            width: 68, height: 48, borderRadius: 14, background: "#e62117",
                            display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 16px rgba(0,0,0,.35)",
                        }}>
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z" /></svg>
                        </span>
                    </button>
                )}
            </div>
            <a href={youTubeWatchUrl(videoId)} target="_blank" rel="noopener noreferrer"
                style={{ display: "inline-block", marginTop: 6, font: `500 13px ${F}`, color: "#076889" }}>
                Watch on YouTube ↗
            </a>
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
    /** Which to show first when both exist. Defaults to the animation. */
    initial?: Tab;
    /** Shown when the exercise has neither an animation nor a video. */
    fallback?: ReactNode;
    /** Start the video straight away when it is the only media (e.g. after "Watch video"). */
    autoplayVideo?: boolean;
}

/**
 * How an exercise is shown everywhere in the app: its animation and/or its YouTube
 * video. When both exist, an "Animation | Video" switch lets the viewer choose.
 */
export default function ExerciseMedia({ name, poseKey, poseData, videoUrl, initial = "animation", fallback = null, autoplayVideo = false }: ExerciseMediaProps) {
    const videoId = youTubeId(videoUrl);
    const hasAnim = Boolean(poseKey);
    const [tab, setTab] = useState<Tab>(hasAnim && videoId ? initial : hasAnim ? "animation" : "video");

    // Legacy: a non-YouTube web address (e.g. an image) stored before videos were YouTube-only.
    const legacyImage = !videoId && videoUrl && /^https?:\/\//.test(videoUrl) ? videoUrl : null;

    if (!hasAnim && !videoId) {
        if (legacyImage) {
            // eslint-disable-next-line @next/next/no-img-element
            return <img src={legacyImage} alt={name} style={{ width: "100%", maxHeight: 260, objectFit: "contain", display: "block", borderRadius: 12 }} />;
        }
        return <>{fallback}</>;
    }

    const animation = hasAnim ? (
        <ExerciseViewer csvId={poseKey!} {...(poseData ? { poseOverride: poseData } : {})} />
    ) : null;
    const video = videoId ? <YouTubePlayer videoId={videoId} title={name} autoplay={autoplayVideo} /> : null;

    if (!(hasAnim && videoId)) return animation ?? video;

    return (
        <div>
            <div role="tablist" aria-label={`${name}: how to view`}
                style={{ display: "inline-flex", gap: 4, padding: 4, marginBottom: 10, background: "#eef3f8", borderRadius: 10 }}>
                {(["animation", "video"] as const).map(t => {
                    const on = tab === t;
                    return (
                        <button key={t} type="button" role="tab" aria-selected={on} onClick={() => setTab(t)}
                            style={{
                                minHeight: 36, padding: "0 14px", borderRadius: 8, border: 0, cursor: "pointer",
                                background: on ? "#fff" : "transparent", color: on ? "#022449" : "#4f6478",
                                boxShadow: on ? "0 1px 3px rgba(2,36,73,.12)" : "none", font: `600 14px ${F}`,
                                display: "inline-flex", alignItems: "center", gap: 6,
                            }}>
                            {t === "video" && (
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                            )}
                            {t === "animation" ? "Animation" : "Video"}
                        </button>
                    );
                })}
            </div>
            <div role="tabpanel">
                {/* Keep the animation mounted so switching back does not reload it. */}
                <div style={{ display: tab === "animation" ? "block" : "none" }}>{animation}</div>
                {tab === "video" && video}
            </div>
        </div>
    );
}

/** Small "Video" label for list cards: shows that an exercise has a YouTube video. */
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
