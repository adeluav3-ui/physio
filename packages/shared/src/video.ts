import { z } from "zod";

/**
 * Exercise videos are YouTube videos. `Exercise.videoUrl` stores the 11-character
 * YouTube video ID (e.g. "zjrtioV9Zao"); links in any common form are accepted on
 * input and reduced to that ID.
 */
const ID = /^[A-Za-z0-9_-]{11}$/;
const FROM_URL =
    /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/;

/** The YouTube video ID from an ID or any YouTube link, or null if it is neither. */
export function youTubeId(input: string | null | undefined): string | null {
    const v = input?.trim();
    if (!v) return null;
    if (ID.test(v)) return v;
    return v.match(FROM_URL)?.[1] ?? null;
}

/** Privacy-enhanced embed address (no YouTube cookies until the video is played). */
export const youTubeEmbedUrl = (id: string, autoplay = false) =>
    `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1${autoplay ? "&autoplay=1" : ""}`;

/** Link to open the video in the YouTube app or site. */
export const youTubeWatchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

/** Still image for previews, served by YouTube. */
export const youTubeThumbUrl = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/**
 * Input field for an exercise video: a YouTube link or ID is stored as the ID;
 * an empty string or null removes the video; anything else is rejected.
 */
export const youTubeVideoInputSchema = z
    .string()
    .nullable()
    .transform((v, ctx) => {
        if (v === null || v.trim() === "") return null;
        const id = youTubeId(v);
        if (!id) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a YouTube link or 11-character video ID" });
            return z.NEVER;
        }
        return id;
    });
