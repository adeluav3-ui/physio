import Link from "next/link";

export const metadata = { title: "Terms of Use", description: "The terms for using Rehab360, the online rehabilitation platform for patients and specialists in Nigeria.", alternates: { canonical: "/legal/terms" } };

const S: React.CSSProperties = { marginBottom: "28px" };
const H2: React.CSSProperties = { font: "700 18px 'Figtree',system-ui,sans-serif", color: "#022449", margin: "0 0 10px" };
const P: React.CSSProperties = { font: "400 15px/1.65 'Figtree',system-ui,sans-serif", color: "#334155", margin: "0 0 10px" };
const LI: React.CSSProperties = { font: "400 15px/1.65 'Figtree',system-ui,sans-serif", color: "#334155", marginBottom: "8px" };
const UL: React.CSSProperties = { paddingLeft: "20px", margin: "0 0 10px" };

export default function TermsPage() {
    return (
        <div style={{ maxWidth: "760px", margin: "0 auto", padding: "48px 24px 64px", fontFamily: "'Figtree',system-ui,sans-serif", color: "#022449" }}>
            <Link href="/" style={{ font: "500 14px 'Figtree',sans-serif", color: "#076889", textDecoration: "none" }}>← Back to Rehab360</Link>

            <h1 style={{ font: "700 32px 'Figtree',system-ui,sans-serif", margin: "24px 0 4px" }}>Terms of Use</h1>
            <p style={{ font: "400 14px 'Figtree',sans-serif", color: "#64748b", margin: "0 0 32px" }}>
                Rehab360 Pilot · Effective 1 December 2026
            </p>

            <div style={S}>
                <h2 style={H2}>1. About these terms</h2>
                <p style={P}>
                    By creating an account or booking a session, you accept these terms and our Privacy Policy. Rehab360 (&ldquo;we&rdquo;) is based in Ogun State, Nigeria. The pilot runs from 1 December 2026 for up to 3 months. During the pilot, features, prices and rules may change, and we will tell you before they do.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>2. What Rehab360 is, and is not</h2>
                <p style={P}>
                    Rehab360 is a platform that connects patients with independent, licensed specialists for online rehabilitation by chat, audio or video. Specialists are independent professionals. They are responsible for their own clinical advice and treatment. Rehab360 does not itself give medical care.
                </p>
                <p style={P}>
                    Online care has limits. A specialist cannot examine you hands-on, and may tell you that you need to be seen in person.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>3. Not for emergencies</h2>
                <p style={{ ...P, background: "#fef9c3", padding: "12px 16px", borderRadius: "10px", border: "1px solid #fde047" }}>
                    Do not use Rehab360 in an emergency — for example stroke symptoms, chest pain, difficulty breathing or serious injury. Go to the nearest hospital emergency department. If our intake questions show an urgent red flag, we will tell you to go to hospital.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>4. Accounts</h2>
                <ul style={UL}>
                    {[
                        "You must be 18 or older.",
                        "Give accurate information and keep your password private. You are responsible for activity on your account.",
                        "Specialists must hold a valid licence and be verified by us before they can take patients. We check licence numbers against the regulator's register, but you should still use your own judgement.",
                    ].map((item, i) => <li key={i} style={LI}>{item}</li>)}
                </ul>
            </div>

            <div style={S}>
                <h2 style={H2}>5. Booking a session</h2>
                <ul style={UL}>
                    {[
                        "Choose chat, audio or video. A slot is held for 10 minutes while you pay.",
                        "Video sessions last at most 30 minutes and are not recorded by us.",
                        "You need a working internet connection and a private place for your session.",
                        "You must not record a session, or share it, without everyone's consent.",
                    ].map((item, i) => <li key={i} style={LI}>{item}</li>)}
                </ul>
            </div>

            <div style={S}>
                <h2 style={H2}>6. Prices and payment</h2>
                <ul style={UL}>
                    {[
                        "The session price is set on the platform and shown before you pay. A service fee is shown as a separate line.",
                        "You pay in full before the session, through Paystack. We do not store your card details.",
                        "We hold your payment until the session is complete. The specialist is paid after they sign their session note and a further 24 hours have passed. Our share is taken automatically from the specialist's earnings.",
                    ].map((item, i) => <li key={i} style={LI}>{item}</li>)}
                </ul>
            </div>

            <div style={S}>
                <h2 style={H2}>7. Cancellations and refunds</h2>
                <ul style={UL}>
                    {[
                        "More than 24 hours before the session: full refund, including the service fee.",
                        "Between 6 and 24 hours before: refund of 50% of the session price. The service fee is not refunded.",
                        "Less than 6 hours before, or if you do not attend: no refund.",
                        "If the specialist cancels or does not attend: full refund, and we help you rebook.",
                        "If the session fails because of a fault on our side: we will rebook you or refund you.",
                    ].map((item, i) => <li key={i} style={LI}>{item}</li>)}
                </ul>
                <p style={P}>Refunds go back to your original payment method. How quickly they arrive depends on your bank or card provider.</p>
            </div>

            <div style={S}>
                <h2 style={H2}>8. Your care</h2>
                <p style={P}>
                    Your specialist gives advice based on what you tell them, so please be accurate and complete. Follow your exercise programme as advised. Stop and seek help if pain or symptoms get worse. No result is guaranteed.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>9. In-person care and P&amp;O</h2>
                <p style={P}>
                    During the pilot, Rehab360 does not provide in-person visits, clinic care or prosthetic and orthotic (P&amp;O) devices. If your specialist recommends them, we may, with your separate consent, share minimum details with an independent physiotherapist or P&amp;O specialist.
                </p>
                <p style={P}>
                    That arrangement is directly between you and them. You agree the price and payment with them, outside the app, and we suggest you agree the price in writing. Rehab360 is not a party to it and is not responsible for their services.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>10. How you must behave</h2>
                <ul style={UL}>
                    {[
                        "No abuse, harassment or impersonation.",
                        "No misuse of the platform or attempts to break it.",
                        "No sharing your account.",
                    ].map((item, i) => <li key={i} style={LI}>{item}</li>)}
                </ul>
            </div>

            <div style={S}>
                <h2 style={H2}>11. Our content</h2>
                <p style={P}>
                    The platform, the exercise library and the Rehab360 name and logo belong to us or our licensors. You may use exercise programmes prescribed to you for your own use only. You allow us to process the content you submit so we can provide the service.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>12. Suspension and closing your account</h2>
                <p style={P}>
                    We may suspend or close an account for breach of these terms, safety concerns or fraud. You may close your account at any time. We keep records as the Privacy Policy describes.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>13. Limits on our responsibility</h2>
                <p style={P}>
                    The platform is provided as available during the pilot. To the extent the law allows, Rehab360 is not responsible for the clinical advice or treatment of independent specialists, or for indirect or unforeseeable losses. Where we are liable, our total liability for a session is limited to the amount you paid for that session. Nothing here limits liability that the law does not allow us to limit.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>14. Complaints and disputes</h2>
                <p style={P}>
                    Tell us first through the contact details on our website and we will try to resolve it within 14 days. If we cannot, the dispute will be decided by the courts of Ogun State, Nigeria.
                </p>
            </div>

            <div style={S}>
                <h2 style={H2}>15. Changes and governing law</h2>
                <p style={P}>
                    We may update these terms and will notify you before a change takes effect. Using the platform after that means you accept it. These terms are governed by the laws of the Federal Republic of Nigeria.
                </p>
            </div>

            <p style={{ font: "400 13px 'Figtree',sans-serif", color: "#94a3b8", marginTop: "40px" }}>
                Questions? Contact us through <strong>rehab360.com.ng</strong>
            </p>
        </div>
    );
}
