// Helpers for professional experience details (safe for server and client).

/** True when a professional profile is missing the required experience details. */
export function isExperienceIncomplete(p: {
    yearsOfExperience?: number | null;
    currentlyPracticing?: boolean | null;
    practiceName?: string | null;
    practiceLocation?: string | null;
}) {
    if (p.yearsOfExperience === null || p.yearsOfExperience === undefined) return true;
    if (p.currentlyPracticing === null || p.currentlyPracticing === undefined) return true;
    if (p.currentlyPracticing && (!p.practiceName?.trim() || !p.practiceLocation?.trim())) return true;
    return false;
}

/** "5 years' experience" / "1 year's experience" */
export function experienceLabel(years: number) {
    return years === 1 ? "1 year's experience" : `${years} years' experience`;
}
