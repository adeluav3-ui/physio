import { redirect } from "next/navigation";

// The questions that match a patient to a specialist are the intake; its result
// is shown at /app/triage/result. Old links to /app/triage start the intake.
export default function TriageStart() {
    redirect("/app/intake/complaint");
}
