import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Create a free account",
    description: "Sign up to Rehab360 to book an online session with a licensed physiotherapist or rehabilitation specialist, or apply to join as a specialist.",
    alternates: { canonical: "/auth/signup" },
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
    return children;
}
