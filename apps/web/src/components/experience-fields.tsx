"use client";

/**
 * Years of experience + current practice status inputs.
 * Shared by the professional application form and the pro profile tab.
 */

const LABEL: React.CSSProperties = { display: "block", font: "600 13px 'Figtree',sans-serif", marginBottom: "6px" };

function pill(on: boolean): React.CSSProperties {
    return {
        minHeight: 44, padding: "0 20px", borderRadius: "99px", cursor: "pointer",
        font: "600 14px 'Figtree',sans-serif", border: "1.5px solid",
        borderColor: on ? "#1b7d0e" : "#c3d1de",
        background: on ? "#e6f4e1" : "#fff",
        color: on ? "#0f5a08" : "#022449",
        display: "inline-flex", alignItems: "center", fontFamily: "inherit",
    };
}

export function ExperienceFields(props: {
    years: string;
    setYears: (v: string) => void;
    practicing: boolean | null;
    setPracticing: (v: boolean) => void;
    practiceName: string;
    setPracticeName: (v: string) => void;
    practiceLocation: string;
    setPracticeLocation: (v: string) => void;
}) {
    const { years, setYears, practicing, setPracticing, practiceName, setPracticeName, practiceLocation, setPracticeLocation } = props;

    return (
        <>
            <div>
                <label style={LABEL} htmlFor="exp-years">Years of experience</label>
                <input
                    id="exp-years"
                    className="in"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={70}
                    step={1}
                    value={years}
                    onChange={e => setYears(e.target.value.replace(/[^\d]/g, ""))}
                    placeholder="e.g. 5"
                    style={{ maxWidth: "160px" }}
                />
                <p className="muted" style={{ font: "400 12px 'Figtree',sans-serif", marginTop: "6px" }}>
                    Total years practising in your field since qualifying. Shown to patients on your profile.
                </p>
            </div>

            <div>
                <div style={LABEL}>Are you currently practising?</div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }} role="radiogroup" aria-label="Are you currently practising?">
                    <button type="button" role="radio" aria-checked={practicing === true} style={pill(practicing === true)} onClick={() => setPracticing(true)}>
                        Yes
                    </button>
                    <button type="button" role="radio" aria-checked={practicing === false} style={pill(practicing === false)} onClick={() => setPracticing(false)}>
                        No
                    </button>
                </div>
            </div>

            {practicing === true && (
                <>
                    <div>
                        <label style={LABEL} htmlFor="exp-where">Where do you currently practise?</label>
                        <input
                            id="exp-where"
                            className="in"
                            value={practiceName}
                            onChange={e => setPracticeName(e.target.value)}
                            placeholder="Hospital, clinic or practice name"
                            maxLength={200}
                        />
                    </div>
                    <div>
                        <label style={LABEL} htmlFor="exp-location">City / state of that practice</label>
                        <input
                            id="exp-location"
                            className="in"
                            value={practiceLocation}
                            onChange={e => setPracticeLocation(e.target.value)}
                            placeholder="e.g. Ikeja, Lagos"
                            maxLength={200}
                        />
                    </div>
                </>
            )}
        </>
    );
}
