"use client";

import { useEffect, useState } from "react";
import { sessionJoinState } from "@physio/shared";
import Link from "next/link";

type Appointment = {
    id: string; startsAt: string; endsAt: string; status: string;
    mode: string; type: string;
    patient: { user: { name: string } };
    noteSigned?: boolean;
};

type ModeFilter = "ALL" | "VIDEO" | "AUDIO" | "CHAT";

const MODE_LABEL: Record<string, string> = {
    VIDEO: "Video", AUDIO: "Audio", CHAT: "Chat", HOME: "Home visit", ANY: "Any",
};

const TYPE_LABEL: Record<string, string> = {
    ASSESSMENT: "Assessment", FOLLOW_UP: "Follow-up", FIRST_CONSULT: "First consultation",
};

const FILTERS: { key: ModeFilter; label: string }[] = [
    { key: "ALL", label: "All" },
    { key: "VIDEO", label: "Video" },
    { key: "AUDIO", label: "Audio" },
    { key: "CHAT", label: "Chat" },
];

function fmtTime(iso: string) {
    return new Date(iso).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" });
}

function fmtDate(iso: string) {
    return new Date(iso).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" });
}

function initials(name: string) {
    return name.split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase();
}

type ApptStatusInfo = {
    chipLabel: string; chipCls: string; btnLabel: string; btnHref: string; isJoin: boolean; showBtn: boolean;
};

function getStatus(a: Appointment, _isToday: boolean): ApptStatusInfo {
    const isLive = new Date(a.endsAt) > new Date();
    const active = (a.status === "CONFIRMED" || a.status === "IN_PROGRESS") && isLive;

    // Same window the server allows (express sessions are joinable as soon as they are booked).
    const join = sessionJoinState(a);
    if (join.joinable)
        return { chipLabel: join.label, chipCls: "chip ok", btnLabel: "Join", btnHref: `/pro/session/${a.id}`, isJoin: true, showBtn: true };
    if (active)
        return { chipLabel: "Confirmed", chipCls: "chip", btnLabel: "", btnHref: "", isJoin: false, showBtn: false };
    if (a.status === "PENDING")
        return { chipLabel: "Pending", chipCls: "chip warn", btnLabel: "", btnHref: "", isJoin: false, showBtn: false };
    // Past — note signed: chip only, no button
    if (!isLive && a.noteSigned === true)
        return { chipLabel: "Note signed", chipCls: "chip ok", btnLabel: "", btnHref: "", isJoin: false, showBtn: false };
    // Past — still needs a note written
    if (!isLive && (a.status === "CONFIRMED" || a.status === "IN_PROGRESS"))
        return { chipLabel: "Note to sign", chipCls: "chip warn", btnLabel: "Write note", btnHref: `/pro/session/${a.id}/note`, isJoin: false, showBtn: true };
    if (a.status === "COMPLETED" && a.noteSigned === false)
        return { chipLabel: "Note to sign", chipCls: "chip warn", btnLabel: "Write note", btnHref: `/pro/session/${a.id}/note`, isJoin: false, showBtn: true };
    if (a.status === "COMPLETED")
        return { chipLabel: "Note signed", chipCls: "chip ok", btnLabel: "", btnHref: "", isJoin: false, showBtn: false };

    return { chipLabel: a.status.charAt(0) + a.status.slice(1).toLowerCase().replace(/_/g, " "), chipCls: "chip", btnLabel: "", btnHref: "", isJoin: false, showBtn: false };
}

/** Every row has an action: Join or Write note when due, otherwise Open the appointment. */
function withOpen(a: Appointment, s: ApptStatusInfo): ApptStatusInfo {
    return s.showBtn ? s : { ...s, btnLabel: "Open", btnHref: `/pro/appointments/${a.id}`, showBtn: true };
}

function MobileCard({ a, isToday }: { a: Appointment; isToday: boolean }) {
    const { chipLabel, chipCls, btnLabel, btnHref, isJoin, showBtn } = withOpen(a, getStatus(a, isToday));
    const timeStr = isToday
        ? `${fmtTime(a.startsAt)}–${fmtTime(a.endsAt)}`
        : `${fmtDate(a.startsAt)} · ${fmtTime(a.startsAt)}`;

    return (
        <div className="card" style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ font: "700 16px/1.25 'Figtree',sans-serif", overflowWrap: "anywhere", color: "#022449" }}>
                    {a.patient.user.name}
                </div>
                <div style={{ font: "400 15px 'Figtree',sans-serif", color: "#4f6478", marginTop: 2 }}>
                    {TYPE_LABEL[a.type] ?? a.type} · {MODE_LABEL[a.mode] ?? a.mode}
                </div>
                <div style={{ font: "600 15px 'Figtree',sans-serif", color: "#022449", marginTop: 2 }}>
                    {timeStr}
                </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, flexShrink: 0 }}>
                <span className={chipCls}>{chipLabel}</span>
                {showBtn && (
                    <Link href={btnHref} className={isJoin ? "btn" : "btn2"}
                        style={{ minHeight: 44, minWidth: 80, fontSize: 15, padding: "0 14px", textAlign: "center", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                        {btnLabel}
                    </Link>
                )}
            </div>
        </div>
    );
}

function DesktopRow({ a, isToday }: { a: Appointment; isToday: boolean }) {
    const { chipLabel, chipCls, btnLabel, btnHref, isJoin, showBtn } = withOpen(a, getStatus(a, isToday));
    const timeStr = isToday
        ? `${fmtTime(a.startsAt)}–${fmtTime(a.endsAt)}`
        : `${fmtDate(a.startsAt)} · ${fmtTime(a.startsAt)}`;

    return (
        <div className="row" style={{ flexWrap: "nowrap" }}>
            {/* Avatar */}
            <div style={{ width: 44, height: 44, borderRadius: 99, background: "#e6f4e1", color: "#0f5a08", display: "flex", alignItems: "center", justifyContent: "center", font: "700 15px 'Figtree',sans-serif", flexShrink: 0 }}>
                {initials(a.patient.user.name)}
            </div>
            {/* Name + meta */}
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ font: "600 15px 'Figtree',sans-serif", color: "#022449", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {a.patient.user.name}
                </div>
                <div style={{ font: "400 14px 'Figtree',sans-serif", color: "#4f6478" }}>
                    {TYPE_LABEL[a.type] ?? a.type} · {MODE_LABEL[a.mode] ?? a.mode}
                </div>
            </div>
            {/* Time */}
            <div style={{ width: 160, font: "600 14px 'Figtree',sans-serif", color: "#022449", flexShrink: 0 }}>
                {timeStr}
            </div>
            {/* Chip */}
            <span className={chipCls} style={{ flexShrink: 0 }}>{chipLabel}</span>
            {/* Button */}
            {showBtn && (
                <Link href={btnHref} className={isJoin ? "btn" : "btn2"}
                    style={{ minHeight: 44, minWidth: 80, fontSize: 15, padding: "0 14px", flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                    {btnLabel}
                </Link>
            )}
        </div>
    );
}

function Section({ title, items, empty, isToday }: {
    title: string; items: Appointment[]; empty?: string; isToday?: boolean;
}) {
    const today = !!isToday;
    return (
        <div style={{ marginBottom: 16 }}>
            {/* Mobile path */}
            <div className="only-phone">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <h2 style={{ font: "700 16px 'Figtree',sans-serif", color: "#022449", margin: 0 }}>{title}</h2>
                    <span style={{ font: "600 13px 'Figtree',sans-serif", color: "#4f6478" }}>{items.length}</span>
                </div>
                {items.length === 0 ? (
                    <div className="card" style={{ padding: "14px 16px", font: "400 14px 'Figtree',sans-serif", color: "#4f6478" }}>
                        {empty ?? "None"}
                    </div>
                ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {items.map(a => <MobileCard key={a.id} a={a} isToday={today} />)}
                    </div>
                )}
            </div>

            {/* Desktop path */}
            <div className="card only-desktop" style={{ padding: "0 20px 8px" }}>
                <h2 style={{ font: "700 17px 'Figtree',sans-serif", color: "#022449", padding: "14px 0 4px", margin: 0 }}>{title}</h2>
                {items.length === 0 ? (
                    <div style={{ padding: "12px 0 10px", font: "400 14px 'Figtree',sans-serif", color: "#4f6478" }}>
                        {empty ?? "None"}
                    </div>
                ) : (
                    items.map(a => <DesktopRow key={a.id} a={a} isToday={today} />)
                )}
            </div>
        </div>
    );
}

export default function PhysioAppointmentsPage() {
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [loading, setLoading] = useState(true);
    const [modeFilter, setModeFilter] = useState<ModeFilter>("ALL");

    // Load now, then check again every 20 seconds while the page is on screen, so a
    // new booking (an express session especially) and its Join button show up
    // without reloading.
    useEffect(() => {
        const load = () => fetch("/api/proxy/booking/appointments")
            .then(r => r.ok ? r.json() : null)
            .then((list: Appointment[] | null) => { if (list) setAppointments(list); })
            .catch(() => {})
            .finally(() => setLoading(false));
        void load();
        const tick = () => { if (document.visibilityState === "visible") void load(); };
        const timer = setInterval(tick, 20_000);
        document.addEventListener("visibilitychange", tick);
        return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
    }, []);

    const now = new Date();
    const todayKey = now.toDateString();

    const isLive = (a: Appointment) => new Date(a.endsAt) > now;
    const isActive = (a: Appointment) =>
        (a.status === "CONFIRMED" || a.status === "IN_PROGRESS") && isLive(a);

    const applyFilter = (list: Appointment[]) =>
        modeFilter === "ALL" ? list : list.filter(a => a.mode === modeFilter);

    const today = applyFilter(appointments.filter(a =>
        isActive(a) && new Date(a.startsAt).toDateString() === todayKey,
    ).sort((a, b) => a.startsAt.localeCompare(b.startsAt)));

    const upcoming = applyFilter(appointments.filter(a =>
        isActive(a) &&
        new Date(a.startsAt).toDateString() !== todayKey &&
        new Date(a.startsAt) > now,
    ).sort((a, b) => a.startsAt.localeCompare(b.startsAt)));

    const past = applyFilter(appointments.filter(a =>
        a.status === "COMPLETED" || a.status === "REFUNDED" || a.status === "NO_SHOW" ||
        ((a.status === "CONFIRMED" || a.status === "IN_PROGRESS") && !isLive(a)),
    ).sort((a, b) => b.startsAt.localeCompare(a.startsAt)));

    const filterPills = FILTERS.map(f => (
        <button key={f.key} type="button" aria-pressed={modeFilter === f.key} onClick={() => setModeFilter(f.key)} style={{
            minHeight: 44, padding: "0 16px", borderRadius: 99, border: "1px solid",
            borderColor: modeFilter === f.key ? "#4eb91e" : "#c3d1de",
            background: modeFilter === f.key ? "#e6f4e1" : "#fff",
            color: modeFilter === f.key ? "#0f5a08" : "#022449",
            font: "600 15px 'Figtree',sans-serif", display: "inline-flex", alignItems: "center", flexShrink: 0,
            whiteSpace: "nowrap" as const, cursor: "pointer", fontFamily: "inherit",
        }}>
            {f.label}
        </button>
    ));

    return (
        <div>
            {/* Page header */}
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
                <div>
                    <h1 style={{ font: "700 24px 'Figtree',sans-serif", margin: 0, color: "#022449" }}>Appointments</h1>
                    <div style={{ font: "400 15px 'Figtree',sans-serif", color: "#4f6478", marginTop: 4 }}>
                        Your schedule · {today.length + upcoming.length} upcoming
                    </div>
                </div>
                {/* Desktop: pills in header row */}
                <div className="only-desktop-flex" role="group" aria-label="Filter by session mode" style={{ gap: 10 }}>
                    {filterPills}
                </div>
            </div>

            {/* Mobile: pills row (horizontal scroll) */}
            <div className="only-phone-flex" role="group" aria-label="Filter by session mode" style={{ gap: 8, overflowX: "auto", paddingBottom: 4, marginBottom: 16, scrollbarWidth: "none" }}>
                {filterPills}
            </div>

            {loading ? (
                <div style={{ font: "400 14px 'Figtree',sans-serif", color: "#4f6478", padding: "20px 0" }}>Loading…</div>
            ) : (
                <>
                    <Section title="Today" items={today} empty="No sessions today." isToday />
                    <Section title="Upcoming" items={upcoming} empty="No upcoming appointments." />
                    <Section title="Past" items={past} empty="No past appointments yet." />
                </>
            )}
        </div>
    );
}
