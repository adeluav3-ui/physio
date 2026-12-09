import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Log in",
    description: "Log in to Rehab360 to see your appointments, messages and exercise plan.",
    alternates: { canonical: "/auth/login" },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
    return children;
}
