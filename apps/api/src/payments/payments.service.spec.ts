import { PaymentsService } from "./payments.service.js";

const AMOUNT = 1_000_000; // 1,000,000 kobo = 10,000 NGN
const APPT_ID = "appt-ledger-test";
const PAYMENT_ID = "pay-001";

function makePrisma(lastBalance: number) {
    return {
        client: {
            payment: {
                findUnique: jest.fn().mockResolvedValue({
                    id: PAYMENT_ID,
                    amountKobo: AMOUNT,
                    entries: lastBalance === 0
                        ? []
                        : [{ balanceAfterKobo: lastBalance }],
                }),
                update: jest.fn().mockResolvedValue({}),
            },
            ledgerEntry: {
                create: jest.fn().mockImplementation(({ data }) => Promise.resolve(data)),
            },
            $transaction: jest.fn().mockImplementation((fn: any) => fn({ payment: { update: jest.fn() } })),
        },
    };
}

function makeAudit() {
    return { record: jest.fn().mockResolvedValue(undefined) };
}

function makeProvider() {
    return {
        refund: jest.fn().mockResolvedValue({ status: "success", raw: {} }),
    };
}

function buildService(lastBalance: number) {
    const prisma = makePrisma(lastBalance);
    const audit = makeAudit();
    const events = { emit: jest.fn() };
    const svc = new PaymentsService(prisma as any, audit as any, events as any);
    (svc as any).provider = makeProvider();
    return { svc, prisma };
}

describe("ledger arithmetic — CHARGE + HOLD = 0", () => {
    it("CHARGE entry gets balanceAfter = amountKobo (first entry, lastBalance=0)", async () => {
        const { svc, prisma } = buildService(0);
        await svc.recordLedger({ appointmentId: APPT_ID, type: "CHARGE", amountKobo: AMOUNT });
        const createCall = prisma.client.ledgerEntry.create.mock.calls[0]![0].data;
        expect(createCall.balanceAfterKobo).toBe(AMOUNT);
    });

    it("HOLD entry after CHARGE gets balanceAfter = 0", async () => {
        const { svc, prisma } = buildService(AMOUNT);
        await svc.recordLedger({ appointmentId: APPT_ID, type: "HOLD", amountKobo: -AMOUNT });
        const createCall = prisma.client.ledgerEntry.create.mock.calls[0]![0].data;
        expect(createCall.balanceAfterKobo).toBe(0);
    });
});

// Releasing a held payment after a session: the patient's payment is split into the
// professional's payout, the platform commission (10% of the session price) and the
// service fee (5% of the session price, capped at NGN 500). Worked examples:
//   Standard session, price NGN 10,000: patient paid 10,500 -> payout 9,000
//   Standard session, price NGN 20,000: patient paid 20,500 (fee capped) -> payout 18,000
//   Package session (no service fee), price NGN 10,000 -> payout 9,000
describe("releaseToPhysio pays the professional the right amount", () => {
    async function release(payment: { amountKobo: number; serviceFeeBpsPaid?: number }) {
        const prisma = {
            client: {
                payment: {
                    findUnique: jest.fn().mockResolvedValue({ id: PAYMENT_ID, status: "HELD", entries: [], ...payment }),
                    update: jest.fn().mockResolvedValue({}),
                },
                ledgerEntry: {
                    create: jest.fn().mockImplementation(({ data }) => Promise.resolve(data)),
                },
                $transaction: jest.fn().mockImplementation((fn: any) => fn({ payment: { update: jest.fn() } })),
            },
        };
        const svc = new PaymentsService(prisma as any, makeAudit() as any, { emit: jest.fn() } as any);
        await svc.releaseToPhysio(APPT_ID);
        const entries: Record<string, number> = {};
        for (const c of prisma.client.ledgerEntry.create.mock.calls) entries[c[0].data.type] = c[0].data.amountKobo;
        return entries;
    }

    it("standard session: NGN 10,500 paid -> NGN 9,000 to the professional", async () => {
        const e = await release({ amountKobo: 1_050_000, serviceFeeBpsPaid: 500 });
        expect(e.PHYSIO_PAYOUT).toBe(900_000);
        expect(e.COMMISSION).toBe(100_000);
        expect(e.SERVICE_FEE).toBe(50_000);
    });

    it("standard session with the service fee capped: NGN 20,500 paid -> NGN 18,000", async () => {
        const e = await release({ amountKobo: 2_050_000, serviceFeeBpsPaid: 500 });
        expect(e.PHYSIO_PAYOUT).toBe(1_800_000);
        expect(e.COMMISSION).toBe(200_000);
        expect(e.SERVICE_FEE).toBe(50_000);
    });

    it("package session (no service fee): NGN 10,000 -> NGN 9,000", async () => {
        const e = await release({ amountKobo: 1_000_000, serviceFeeBpsPaid: 0 });
        expect(e.PHYSIO_PAYOUT).toBe(900_000);
        expect(e.COMMISSION).toBe(100_000);
        expect(e.SERVICE_FEE).toBe(0);
    });

    it("every naira released is accounted for: payout + commission + fee = amount paid", async () => {
        for (const amountKobo of [1_050_000, 2_050_000, 735_000, 99_999]) {
            const e = await release({ amountKobo, serviceFeeBpsPaid: 500 });
            expect(e.RELEASE).toBe(-amountKobo);
            expect(e.PHYSIO_PAYOUT! + e.COMMISSION! + e.SERVICE_FEE!).toBe(amountKobo);
            expect(e.PHYSIO_PAYOUT).toBeGreaterThan(0);
        }
    });

    it("does nothing if the payment is not being held", async () => {
        const e = await release({ amountKobo: 1_050_000, serviceFeeBpsPaid: 500, status: "RELEASED" } as any);
        expect(Object.keys(e)).toHaveLength(0);
    });
});

