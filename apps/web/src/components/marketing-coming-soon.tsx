import { Megaphone } from "lucide-react";

/** Shown in place of the Marketing tab until it launches. Says nothing about what the tab will hold. */
export function MarketingComingSoon() {
    return (
        <div className="mk-page">
            <header className="mk-head">
                <div>
                    <h1>Marketing</h1>
                </div>
            </header>
            <section className="card mk-soon" aria-labelledby="mk-soon-title">
                <span className="mk-soon-icon" aria-hidden>
                    <Megaphone size={28} strokeWidth={2} />
                </span>
                <h2 id="mk-soon-title">Coming soon</h2>
                <p className="mk-muted">This section is not available yet. We will let you know when it opens.</p>
            </section>
        </div>
    );
}
