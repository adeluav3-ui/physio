"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requireSession } from "@/lib/session";
import { LANDING_FOCUS_TAG } from "@/lib/landing-config";

/** After the focus is saved, refresh the public pages that show it straight away. */
export async function refreshLandingPages() {
    await requireSession(["ADMIN"]);
    revalidateTag(LANDING_FOCUS_TAG);
    revalidatePath("/");
}
