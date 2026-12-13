/**
 * Exercises that have an animation in the library's pose file
 * (apps/web/public/exercise-data/poses.json, a copy of packages/exercise-animation's).
 * A test checks this list against the file, so update both together.
 */
export const ANIMATED_EXERCISE_IDS: ReadonlySet<string> = new Set([
    "BK-001", "BK-002", "BK-003", "BK-004", "BK-005", "BK-006", "BK-007", "BK-008", "BK-009", "BK-010",
    "BK-011", "BK-012", "BK-013", "BK-014", "BK-015", "BK-016", "BK-017", "BK-018", "BK-019", "BK-020",
    "BK-021", "BK-022", "BK-023", "BK-024", "BK-025", "BK-026", "BK-027", "FC-001", "FC-002", "FC-003",
    "FC-004", "FC-005", "FC-006", "FC-007", "FC-008", "FC-009", "FC-010", "FC-011", "FC-012", "FC-013",
    "FC-014", "HP-001", "HP-002", "HP-003", "HP-004", "HP-005", "HP-006", "HP-007", "HP-008", "HP-009",
    "HP-010", "HP-011", "HP-012", "HP-013", "LL-001", "LL-002", "LL-003", "LL-004", "LL-005", "LL-006",
    "LL-007", "LL-008", "LL-009", "LL-010", "LL-011", "LL-012", "LL-013", "LL-014", "LL-015", "LL-016",
    "LL-017", "LL-018", "LL-019", "LL-020", "LL-021", "LL-022", "LL-023", "LL-024", "LL-025", "LL-026",
    "LL-027", "LL-028", "UL-001", "UL-002", "UL-003", "UL-004", "UL-005", "UL-006", "UL-007", "UL-008",
    "UL-009", "UL-010", "UL-011", "UL-012", "UL-013", "UL-014", "UL-015", "UL-016", "UL-017", "UL-018",
    "UL-019", "UL-020", "UL-021", "UL-022", "UL-023", "UL-024", "UL-025",
]);

/**
 * Only exercises with an animation are live: listed in any exercise library and
 * allowed into plans, sessions and shared links. That is either an animation in the
 * pose file, or a custom pose saved on the exercise itself.
 */
export function hasAnimation(ex: { poseKey?: string | null | undefined; poseData?: unknown }): boolean {
    if (!ex.poseKey) return false;
    return ANIMATED_EXERCISE_IDS.has(ex.poseKey) || (ex.poseData !== null && ex.poseData !== undefined);
}
