import PatientShell from "@/components/patient-shell";
import type { Metadata } from "next";
import { PRIVATE_ROBOTS } from "@/lib/site";

// Logged-in area: keep out of search results.
export const metadata: Metadata = { robots: PRIVATE_ROBOTS };

export default function PatientLayout({ children }: { children: React.ReactNode }) {
    return <PatientShell>{children}</PatientShell>;
}
