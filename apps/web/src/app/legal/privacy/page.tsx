import Link from "next/link";

export const metadata = { title: "Privacy Policy", description: "How Rehab360 collects, uses and protects your personal and health information.", alternates: { canonical: "/legal/privacy" } };

const S: React.CSSProperties = { marginBottom: "28px" };
const H2: React.CSSProperties = { font: "700 18px 'Figtree',system-ui,sans-serif", color: "#022449", margin: "0 0 10px" };
const P: React.CSSProperties = { font: "400 15px/1.65 'Figtree',system-ui,sans-serif", color: "#334155", margin: "0 0 10px" };
const LI: React.CSSProperties = { font: "400 15px/1.65 'Figtree',system-ui,sans-serif", color: "#334155", marginBottom: "8px" };
const UL: React.CSSProperties = { paddingLeft: "20px", margin: "0 0 10px" };

export default function PrivacyPage() {
    return (
        <div style={{ maxWidth: "760px", margin: "0 auto", padding: "48px 24px 64px", fontFamily: "'Figtree',system-ui,sans-serif", color: "#022449" }}>
            <Link href="/" style={{ font: "500 14px 'Figtree',sans-serif", color: "#076889", textDecoration: "none" }}>← Back to Rehab360</Link>

            <h1 style={{ font: "700 32px 'Figtree',system-ui,sans-serif", margin: "24px 0 4px" }}>Privacy Policy</h1>
            <p style={{ font: "400 14px 'Figtree',sans-serif", color: "#64748b", margin: "0 0 32px" }}>
                Rehab360 Pilot · Effective 30 November 2026
            </p>

            <div style={S}>
                <h2 style={H2}>1. Who we are</h2>
                <p style={P}>
                    Rehab360 (&ldquo;we&rdquo;, &ldquo;us&rdquo;) is based in Ogun State, Nigeria. We run an online platform where patients book and pay for rehabilitation sessions (physiotherapy, occupational therapy, speech therapy and related care) with independent, licensed specialists.
                </p>
                <p style={P}>
                    We are the &ldquo;data controller&rdquo; for the personal data described here under the Nigeria Data Protection Act 2023 (NDPA). For privacy questions or to use your rights, contact us through the contact details on our website, rehab360.com.ng.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>2. What we collect</h2>
                <p style={{ ...P, fontWeight: 600 }}>If you are a patient:</p>
                <ul style={UL}>
                    {[
                        "Account details: name, phone number, email and password.",
                        "Health information you give us: your reason for visiting, triage answers, medical history you enter, and pain and function scores.",
                        "Records made during your care: notes written by your specialist, exercise programmes, session type and time, and messages sent in chat sessions.",
                        "Payment information: payments are handled by Paystack. We receive the amount and a confirmation, not your card number.",
                        "Feedback you give after sessions and at the end of the pilot.",
                        "Technical data: device type, IP address, log-in times, and a log of who has viewed your record.",
                    ].map((item, i) => <li key={i} style={LI}>{item}</li>)}
                </ul>
                <p style={{ ...P, fontWeight: 600, marginTop: 10 }}>If you are a specialist:</p>
                <ul style={UL}>
                    {[
                        "Name, discipline, licence number, certificate, photo, state and city.",
                        "Optional: whether you can do home visits, your maximum travel distance, and your indemnity cover document.",
                        "Your bank account details for payouts.",
                        "Feedback you give, and your activity on the platform.",
                    ].map((item, i) => <li key={i} style={LI}>{item}</li>)}
                </ul>
                <p style={{ ...P, fontWeight: 600, marginTop: 10 }}>If you join our waitlist:</p>
                <p style={P}>Name, phone or email, discipline, licence number, city, and how you found us. No health information.</p>
                <p style={P}>Video and audio sessions are not recorded by us.</p>
            </div>

            <div style={S}>
                <h2 style={H2}>3. Why we use your data</h2>
                <ul style={UL}>
                    {[
                        "To run the service: create your account, match you with a specialist, book and run sessions, and keep your record. (Contract and consent.)",
                        "To use your health information: only with your clear consent, given when you sign up. You can withdraw it at any time.",
                        "To take payment and pay specialists. (Contract.)",
                        "For your safety: red-flag triage, and in-person or P&O requests you ask for. (Consent.)",
                        "To check that specialists are licensed. (Legitimate interests and legal duty.)",
                        "To improve the platform and learn from the pilot, using your feedback and outcome scores. Reports use anonymous or combined figures, not your name.",
                        "To keep the platform secure and prevent fraud, including access logs. (Legitimate interests.)",
                        "To meet legal obligations.",
                    ].map((item, i) => <li key={i} style={LI}>{item}</li>)}
                </ul>
                <p style={P}>We do not sell your personal data and we do not use health data for advertising.</p>
            </div>

            <div style={S}>
                <h2 style={H2}>4. Who sees your information</h2>
                <ul style={UL}>
                    {[
                        "Your specialist sees your intake and notes for sessions with them. Another specialist sees them only if you agree to a referral.",
                        "Rehab360 staff see only what they need. Customer relations staff cannot open clinical notes. Every access to a patient record is logged.",
                        "An outside physiotherapist or P&O specialist receives your details only after your separate consent, and only the minimum: name, phone, address, short complaint and any red flags.",
                        "Service providers that process data for us: Paystack (payments), Daily (video and audio), Resend (email), Vercel (website hosting), Render (servers) and Neon (database). They may only use your data to provide their service to us.",
                        "Authorities, where the law requires it or to protect someone's safety.",
                    ].map((item, i) => <li key={i} style={LI}>{item}</li>)}
                </ul>
            </div>

            <div style={S}>
                <h2 style={H2}>5. Transfers outside Nigeria</h2>
                <p style={P}>
                    Some of our providers store or process data outside Nigeria. We choose providers with security commitments, and we put the safeguards the NDPA requires in place.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>6. How long we keep it</h2>
                <ul style={UL}>
                    {[
                        "Clinical records: for as long as needed to provide your care and to meet professional record-keeping rules.",
                        "Payment records: for as long as accounting and tax rules require.",
                        "Waitlist details: until you ask to be removed, or 12 months after the pilot ends.",
                        "Specialist verification documents: while your account is active, and for a reasonable period afterwards.",
                        "In-person and P&O request details: we ask the outside practitioner to delete them after the visit, and we delete our copies once the request is closed.",
                        "Anonymous data may be kept longer.",
                    ].map((item, i) => <li key={i} style={LI}>{item}</li>)}
                </ul>
                <p style={P}>After these periods we delete or anonymise the data.</p>
            </div>

            <div style={S}>
                <h2 style={H2}>7. Your rights</h2>
                <p style={P}>
                    You can ask us to give you a copy of your data, correct it, delete it (except records we must keep), limit or object to how we use it, move it to another service, or withdraw consent. Contact us through our website and we will reply within 30 days. If you withdraw consent for health data we may no longer be able to provide care. You can also complain to the Nigeria Data Protection Commission.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>8. Security</h2>
                <p style={P}>
                    We use encrypted connections, access controls by role, private storage for documents, manual checks of specialist licences, and access logs on patient records. No system is perfectly secure. If a breach is likely to put you at risk, we will tell you and the NDPC within the time the law requires.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>9. Cookies</h2>
                <p style={P}>
                    We use only the cookies needed to keep you signed in and the site working. We do not use advertising cookies.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>10. Age</h2>
                <p style={P}>Rehab360 is for people aged 18 and over.</p>
            </div>

            <div style={S}>
                <h2 style={H2}>11. Emergencies</h2>
                <p style={{ ...P, background: "#fef9c3", padding: "12px 16px", borderRadius: "10px", border: "1px solid #fde047" }}>
                    Rehab360 is not an emergency service. In an emergency, go to the nearest hospital.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>12. Changes</h2>
                <p style={P}>
                    This is the pilot version of the policy. If we change it, we will tell you in the app or by email before the change takes effect, and ask for fresh consent where the law requires it.
                </p>
            </div>

            <p style={{ font: "400 13px 'Figtree',sans-serif", color: "#94a3b8", marginTop: "40px" }}>
                Questions? Contact us through <strong>rehab360.com.ng</strong>
            </p>
        </div>
    );
}
