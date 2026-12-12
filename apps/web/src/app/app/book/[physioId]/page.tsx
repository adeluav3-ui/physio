"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { CalendarDays, ChevronLeft } from "lucide-react";
import { DayStrip, ModePicker, SlotGrid, StickyActionBar, type SessionMode } from "@physio/ui";

type Slot = { startsAt: string; durationMinutes: number; mode: "VIDEO" | "HOME" | "CHAT" | "AUDIO" | "ANY" };
type TriageLevel = "GREEN" | "FLAG" | "IN_PERSON_REQUIRED";
type LatestIntake = { id: string; triage: { level: TriageLevel } | null } | null;
type Pro = {
    userId: string;
    user: { name: string };
    discipline: string;
    photoUrl: string | null;
    licenceStatus: string;
    yearsExperience?: number | null;
};
/** From GET /booking/quote: the same rates and fee function the booking uses. */
type Quote = {
    pilot: boolean;
    baseKobo: number;
    serviceFeeBps: number;
    serviceFeeKobo: number;
    videoAddonKobo: number;
    videoAddonRateKobo: number;
    freeVideoSessions: number;
    videoSessionsUsed: number;
    totalKobo: number;
    cancelFreeHours: number;
};

const TZ = "Africa/Lagos";

const DISCIPLINE_LABELS: Record<string, string> = {
    PHYSIOTHERAPY: "Physiotherapist",
    OCCUPATIONAL_THERAPY: "Occupational therapist",
    SPEECH_LANGUAGE_PATHOLOGY: "Speech therapist",
    PROSTHETICS_ORTHOTICS: "Prosthetist / orthotist",
    AUDIOLOGY: "Audiologist",
    CHIROPRACTIC: "Chiropractor",
    DIETETICS: "Dietitian",
    PSYCHOLOGY: "Psychologist",
    SPORTS_MEDICINE: "Sports medicine",
    MASSAGE_THERAPY: "Massage therapist",
};

const MODE_LONG: Record<SessionMode, string> = { VIDEO: "Video call", AUDIO: "Audio call", CHAT: "Chat" };

function userFriendlyError(code: string | undefined): string {
    switch (code) {
        case "INTAKE_REQUIRED": return "You need to complete a health intake before booking.";
        case "PROFILE_INCOMPLETE": return "Please complete your patient profile before booking.";
        case "SLOT_CONFLICT": return "That slot was just taken. Please pick another time.";
        default: return "Something went wrong. Please try again.";
    }
}

const naira = (kobo: number) => `₦${(kobo / 100).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
/** Day key in Lagos time, e.g. 2026-12-08. */
const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-GB", { timeZone: TZ, ...o });
const timeLabel = (iso: string) => fmt(iso, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function useIsDesktop() {
    const [d, setD] = useState(false);
    useEffect(() => {
        const mq = window.matchMedia("(min-width: 1024px)");
        const on = () => setD(mq.matches);
        on(); mq.addEventListener("change", on);
        return () => mq.removeEventListener("change", on);
    }, []);
    return d;
}

function ProCard({ pro }: { pro: Pro | null }) {
    const sub = pro ? [DISCIPLINE_LABELS[pro.discipline] ?? pro.discipline, pro.yearsExperience ? `${pro.yearsExperience} yrs` : null].filter(Boolean).join(" · ") : "";
    return (
        <div className="card bk-pro">
            <div className="bk-avatar">
                {pro?.photoUrl
                    ? <img src={pro.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    : (pro?.user.name ?? "?").split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
                <div className="bk-pro-name">{pro?.user.name ?? "Loading…"}</div>
                <div className="bk-muted">{sub}</div>
            </div>
            {pro?.licenceStatus === "VERIFIED" && <span className="chip ok" style={{ flexShrink: 0 }}>MRTB verified</span>}
        </div>
    );
}

export default function BookPage() {
    const router = useRouter();
    const params = useParams<{ physioId: string }>();
    const isDesktop = useIsDesktop();
    const [slots, setSlots] = useState<Slot[]>([]);
    const [pro, setPro] = useState<Pro | null>(null);
    const [quote, setQuote] = useState<Quote | null>(null);
    const [quoteFailed, setQuoteFailed] = useState(false);
    const [intake, setIntake] = useState<LatestIntake | undefined>(undefined);
    const [mode, setMode] = useState<SessionMode>("VIDEO");
    const [selectedDay, setSelectedDay] = useState<string | null>(null);
    const [selectedTime, setSelectedTime] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [step, setStep] = useState<1 | 2 | 3>(1);

    useEffect(() => {
        Promise.all([
            fetch(`/api/proxy/booking/slots/${params.physioId}`).then(r => r.ok ? r.json() : []),
            fetch("/api/proxy/triage/latest").then(r => r.ok ? r.json() : null),
            fetch(`/api/proxy/physios/${params.physioId}`).then(r => r.ok ? r.json() : null),
        ])
            .then(([slotsData, intakeData, proData]) => {
                const all: Slot[] = slotsData ?? [];
                setSlots(all);
                setIntake(intakeData);
                setPro(proData);
                if (all.length > 0) {
                    setSelectedDay(dayKey(all[0]!.startsAt));
                    const firstMode = all[0]!.mode;
                    if (firstMode !== "ANY" && firstMode !== "HOME") setMode(firstMode);
                }
            })
            .catch(e => setError((e as Error).message));
        // This page books a first consultation (ASSESSMENT).
        fetch("/api/proxy/booking/quote?type=ASSESSMENT")
            .then(r => r.ok ? r.json() : Promise.reject())
            .then((q: Quote) => setQuote(q))
            .catch(() => setQuoteFailed(true));
    }, [params.physioId]);

    useEffect(() => {
        if (intake === null) router.replace("/app/intake/complaint");
    }, [intake, router]);

    /* Slots offered in the chosen mode (ANY slots work for every mode), grouped by Lagos day */
    const filtered = slots.filter(s => s.mode === mode || s.mode === "ANY")
        .filter((s, i, all) => all.findIndex(x => x.startsAt === s.startsAt) === i);
    const byDay = filtered.reduce<Record<string, Slot[]>>((acc, s) => {
        (acc[dayKey(s.startsAt)] ??= []).push(s);
        return acc;
    }, {});
    const days = Object.keys(byDay).sort().slice(0, 7);
    const timesForDay = selectedDay ? (byDay[selectedDay] ?? []) : [];
    const fits = (s: Slot, m: SessionMode) => s.mode === m || s.mode === "ANY";
    const selectedSlot = slots.find(s => s.startsAt === selectedTime && fits(s, mode)) ?? null;

    const availableModes = new Set(
        slots.flatMap(s => s.mode === "ANY" ? ["VIDEO", "AUDIO", "CHAT"] : s.mode !== "HOME" ? [s.mode] : []),
    );

    function changeMode(m: SessionMode) {
        setMode(m);
        // A slot offered only in another mode no longer fits: pick again.
        if (selectedTime && !slots.some(s => s.startsAt === selectedTime && fits(s, m))) {
            setSelectedTime(null);
            if (!isDesktop) setStep(1);
        }
        const keys = Object.keys(slots.filter(s => s.mode === m || s.mode === "ANY").reduce<Record<string, 1>>((a, s) => { a[dayKey(s.startsAt)] = 1; return a; }, {}));
        if (selectedDay && !keys.includes(selectedDay)) setSelectedDay(keys.sort()[0] ?? null);
    }

    async function onPay() {
        if (!selectedTime || !intake) return;
        setLoading(true);
        setError(null);
        try {
            const res = await fetch("/api/proxy/booking", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    physioId: params.physioId,
                    intakeId: intake.id,
                    type: "ASSESSMENT",
                    mode,
                    startsAt: selectedTime,
                    durationMinutes: selectedSlot?.durationMinutes ?? 30,
                }),
            });
            if (!res.ok) {
                const body = await res.json().catch(() => ({}));
                const code: string | undefined = body.code;
                if (code === "INTAKE_REQUIRED") { router.push("/app/intake/complaint"); return; }
                throw new Error(userFriendlyError(code));
            }
            const { authorizationUrl, appointmentId } = await res.json();
            if (authorizationUrl) window.location.href = authorizationUrl;
            else router.replace(`/app/appointments/${appointmentId}`);
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setLoading(false);
        }
    }

    /* IN_PERSON_REQUIRED gate */
    if (intake?.triage?.level === "IN_PERSON_REQUIRED") {
        return (
            <div className="bk-gate">
                <div className="card" style={{ background: "#fde8e8", borderColor: "#f3b4b4" }}>
                    <h1 style={{ font: "700 18px 'Figtree',sans-serif", color: "#8f1d1d", margin: 0 }}>Urgent care recommended</h1>
                    <p style={{ font: "400 15px/1.5 'Figtree',sans-serif", color: "#8f1d1d", marginTop: 8 }}>
                        Your symptoms need urgent in-person evaluation. Online booking is not available.
                        Please visit your nearest A&amp;E or call your GP immediately.
                    </p>
                    <p style={{ font: "500 15px 'Figtree',sans-serif", color: "#8f1d1d", marginTop: 6 }}>
                        Emergency? Call <strong>112</strong> now.
                    </p>
                </div>
                <button type="button" className="btn btn2" style={{ minHeight: 48 }} onClick={() => router.back()}>Go back</button>
            </div>
        );
    }

    if (intake === undefined) {
        return <div className="bk-gate" style={{ alignItems: "center", justifyContent: "center" }}><span className="bk-muted">Loading…</span></div>;
    }

    // ── Pieces shared by phone steps and the desktop layout ──────────────────
    const free = quote ? Math.max(quote.freeVideoSessions - quote.videoSessionsUsed, 0) : 0;
    const videoFree = !!quote && free > 0;
    const modeDetails = {
        VIDEO: {
            sub: <>Face to face on your phone{videoFree && <span className="chip ok bk-free">{quote!.videoSessionsUsed + 1} of {quote!.freeVideoSessions} free</span>}</>,
            right: !quote ? "" : quote.videoAddonKobo > 0 ? `+${naira(quote.videoAddonKobo)}` : videoFree ? "Free" : "Included",
        },
        AUDIO: { sub: "Voice only, uses less data", right: "Included" },
        CHAT: { sub: "Type messages in real time, no call", right: "Included" },
    };
    const unavailable = (["VIDEO", "AUDIO", "CHAT"] as const).filter(m => slots.length > 0 && !availableModes.has(m));

    const timePicker = (
        <>
            {days.length === 0 ? (
                <p className="bk-muted" style={{ margin: 0 }}>
                    No open times for {MODE_LONG[mode].toLowerCase()} in the next two weeks.{slots.length > 0 ? " Try another way to meet." : ""}
                </p>
            ) : (
                <>
                    <DayStrip label="Choose a day" value={selectedDay}
                        onChange={(k) => { setSelectedDay(k); setSelectedTime(null); }}
                        days={days.map(k => {
                            const iso = byDay[k]![0]!.startsAt;
                            return { key: k, dow: fmt(iso, { weekday: "short" }), num: fmt(iso, { day: "numeric" }), ariaLabel: fmt(iso, { weekday: "long", day: "numeric", month: "long" }) };
                        })} />
                    {selectedDay && (
                        <div className="bk-muted" style={{ fontWeight: 600 }}>
                            {fmt(byDay[selectedDay]![0]!.startsAt, { weekday: "long", day: "numeric", month: "long" })} · Lagos time
                        </div>
                    )}
                    <SlotGrid label="Available times" value={selectedTime} onChange={setSelectedTime}
                        slots={timesForDay.map(s => ({ key: s.startsAt, label: timeLabel(s.startsAt) }))} />
                </>
            )}
        </>
    );

    const modePicker = (
        <>
            <ModePicker label="How do you want to meet?" value={mode} onChange={changeMode} details={modeDetails} disabled={unavailable} />
            {quote && (
                <div className="card bk-note">
                    Video is free for your first {quote.freeVideoSessions} sessions{quote.videoAddonRateKobo > 0 ? `. After that it adds ${naira(quote.videoAddonRateKobo)}` : ""}.
                    {" "}Audio and chat are always included.
                </div>
            )}
        </>
    );

    const slotSummary = selectedSlot ? (
        <div className="card bk-slot">
            <CalendarDays size={20} strokeWidth={2} aria-hidden />
            <div>
                <div className="bk-pro-name">{fmt(selectedSlot.startsAt, { weekday: "short", day: "numeric", month: "short" })} · {timeLabel(selectedSlot.startsAt)}</div>
                <div className="bk-muted">{selectedSlot.durationMinutes} min · {MODE_LONG[mode]}</div>
            </div>
        </div>
    ) : (
        <div className="card bk-slot"><CalendarDays size={20} strokeWidth={2} aria-hidden /><span className="bk-muted">Pick a time to see your booking.</span></div>
    );

    const priceCard = quote ? (
        <div className="card bk-price">
            <div className="bk-line"><span>First consultation</span><span>{naira(quote.baseKobo)}</span></div>
            <div className="bk-line"><span>Service fee ({(quote.serviceFeeBps / 100).toLocaleString("en-NG")}%)</span><span>{naira(quote.serviceFeeKobo)}</span></div>
            {mode === "VIDEO" && (
                <div className="bk-line"><span>Video add-on</span><span>{quote.videoAddonKobo > 0 ? naira(quote.videoAddonKobo) : "Free"}</span></div>
            )}
            <div className="bk-line bk-total"><span>Total</span><span>{naira(quote.totalKobo)}</span></div>
        </div>
    ) : (
        <div className="card bk-price"><span className="bk-muted">{quoteFailed ? "Could not load the price. Please refresh the page." : "Loading price…"}</span></div>
    );

    const cancelLine = quote ? (
        <p className="bk-small">Free cancellation up to {quote.cancelFreeHours} hours before. After that, refunds follow the cancellation policy.</p>
    ) : null;

    const payLabel = loading ? "Redirecting…" : quote ? `Pay ${naira(quote.totalKobo)}` : "Pay";
    const canPay = !!selectedTime && !!quote && !loading;
    const errorBox = error && <div role="alert" className="bk-error">{error}</div>;

    // ══ Desktop: time and mode cards left, sticky 340px summary right ══════════
    if (isDesktop) {
        return (
            <div className="bk-desk">
                <div className="r-page-header">
                    <div>
                        <h1>Book a session</h1>
                        <p>{pro ? `With ${pro.user.name}` : ""}</p>
                    </div>
                </div>
                <div className="bk-desk-grid">
                    <div className="bk-stack">
                        <section className="card bk-section" aria-labelledby="bk-time-h">
                            <h2 id="bk-time-h" className="bk-h2">1 · Pick a time</h2>
                            {timePicker}
                        </section>
                        <section className="card bk-section" aria-labelledby="bk-mode-h">
                            <h2 id="bk-mode-h" className="bk-h2">2 · How do you want to meet?</h2>
                            {modePicker}
                        </section>
                    </div>
                    <aside className="bk-stack bk-aside" aria-label="Booking summary">
                        <ProCard pro={pro} />
                        {slotSummary}
                        {priceCard}
                        {errorBox}
                        <button type="button" className="btn" style={{ minHeight: 48, width: "100%" }} disabled={!canPay} onClick={onPay}>{payLabel}</button>
                        {cancelLine}
                    </aside>
                </div>
            </div>
        );
    }

    // ══ Phone: three steps with a progress bar and a sticky action ═════════════
    const titles = ["Pick a time", "How do you want to meet?", "Review and pay"];
    return (
        <div className="bk-phone">
            <div className="brand-strip" />
            <header className="bk-head">
                <button type="button" className="bk-back" aria-label={step > 1 ? "Back to the previous step" : "Cancel booking"}
                    onClick={() => step > 1 ? setStep((step - 1) as 1 | 2 | 3) : router.back()}>
                    <ChevronLeft size={20} strokeWidth={2} aria-hidden />
                </button>
                <div style={{ minWidth: 0 }}>
                    <div className="bk-pro-name" style={{ fontSize: 17 }}>Book a session</div>
                    <div className="bk-muted">Step {step} of 3</div>
                </div>
            </header>
            <div className="bk-progress" role="progressbar" aria-label="Booking progress" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step}>
                {[1, 2, 3].map(i => <span key={i} className={i <= step ? "on" : ""} />)}
            </div>

            <main className="bk-body">
                <h1 className="bk-h1">{titles[step - 1]}</h1>
                {step === 1 && (<><ProCard pro={pro} />{timePicker}</>)}
                {step === 2 && modePicker}
                {step === 3 && (<><ProCard pro={pro} />{slotSummary}{priceCard}{cancelLine}</>)}
                {errorBox}
            </main>

            <StickyActionBar>
                {step < 3 ? (
                    <button type="button" className="btn" style={{ minHeight: 48 }} disabled={step === 1 && !selectedTime}
                        onClick={() => setStep((step + 1) as 2 | 3)}>
                        Continue
                    </button>
                ) : (
                    <button type="button" className="btn" style={{ minHeight: 48 }} disabled={!canPay} onClick={onPay}>{payLabel}</button>
                )}
            </StickyActionBar>
        </div>
    );
}
