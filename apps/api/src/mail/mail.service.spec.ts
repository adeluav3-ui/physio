import { MailService } from "./mail.service.js";

type Sent = { to: string; subject: string; html: string; text: string };

function makeService() {
    const config = { get: (k: string) => (k === "APP_URL" ? "https://app.example.test" : undefined) };
    const svc = new MailService(config as never);
    const sent: Sent[] = [];
    (svc as unknown as { send: (...a: string[]) => Promise<void> }).send = async (to, subject, html, text) => {
        sent.push({ to, subject, html, text });
    };
    return { svc, sent };
}

// The false claims the old email made, or close variants.
const falseClaims = /(account|you) (is|are|has been|have been) (now )?(verified|approved)|ready to (use|see patients)/i;

describe("MailService welcome email", () => {
    it.each(["NOT_SUBMITTED", "UNDER_REVIEW", "REJECTED"] as const)(
        "never tells an unapproved physio (%s) that they are verified",
        async (stage) => {
            const { svc, sent } = makeService();
            await svc.sendWelcome("p@example.test", "Tola", "PHYSIO", stage);
            const mail = sent[0]!;
            expect(mail.subject).toMatch(/not approved yet/i);
            expect(mail.text).toMatch(/not been approved yet|not approved yet/i);
            expect(mail.text).not.toMatch(falseClaims);
            expect(mail.html).not.toMatch(falseClaims);
            expect(mail.html).not.toContain("/pro/dashboard");
        },
    );

    it("tells an approved physio they can see patients", async () => {
        const { svc, sent } = makeService();
        await svc.sendWelcome("p@example.test", "Tola", "PHYSIO", "VERIFIED");
        expect(sent[0]!.text).toMatch(/approved|verified/i);
        expect(sent[0]!.html).toContain("https://app.example.test/pro");
    });

    it("confirms a patient's email and links to the app home", async () => {
        const { svc, sent } = makeService();
        await svc.sendWelcome("a@example.test", "Ada", "PATIENT");
        expect(sent[0]!.text).toMatch(/email address is confirmed/i);
        expect(sent[0]!.html).toContain("https://app.example.test/app");
        expect(sent[0]!.html).not.toContain("/app/dashboard");
    });

    it("the application-received email says it is not an approval", async () => {
        const { svc, sent } = makeService();
        await svc.sendApplicationReceived("p@example.test", "Tola");
        expect(sent[0]!.text).toMatch(/not an approval/i);
    });
});
