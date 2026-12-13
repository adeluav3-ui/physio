import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ANIMATED_EXERCISE_IDS, hasAnimation } from "./animated-exercises.js";

const posesPath = fileURLToPath(new URL("../../../apps/web/public/exercise-data/poses.json", import.meta.url));

describe("animated exercises", () => {
    it("matches the pose file the web app loads", () => {
        const poses = JSON.parse(readFileSync(posesPath, "utf8")) as { exercises: Record<string, unknown> };
        expect([...ANIMATED_EXERCISE_IDS].sort()).toEqual(Object.keys(poses.exercises).sort());
    });

    it("is live only with an animation in the file or a custom pose", () => {
        expect(hasAnimation({ poseKey: "HP-001", poseData: null })).toBe(true);
        expect(hasAnimation({ poseKey: "XX-999", poseData: null })).toBe(false);
        expect(hasAnimation({ poseKey: "XX-999", poseData: { keyframes: [] } })).toBe(true);
        expect(hasAnimation({ poseKey: null, poseData: { keyframes: [] } })).toBe(false);
        expect(hasAnimation({})).toBe(false);
    });
});
