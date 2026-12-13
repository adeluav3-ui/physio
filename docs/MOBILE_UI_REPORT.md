# Rehab360 mobile and desktop UI: build report

This covers the "Rehab360: mobile and desktop UI build spec" (sections 0 to 12) and the acceptance checks. Each section was committed to `main` on its own after typecheck, lint and a check at 360, 390, 768 and 1280px wide.

| Section | Commit |
| --- | --- |
| 0. Shared components and app shells | d405f0c |
| 1. Pro session page and try-first exercises | 4f9d78b |
| 2. SOAP note page | f8e6da6 |
| 3. Pro dashboard | 3cf1ed7 |
| 4. Pro appointments | 17d0290 |
| 5. Pro availability | f6faae3 |
| 6. Pro profile | 81a5ec1 |
| 7. Patient booking flow | 0d2413f |
| 8. Patient dashboard | 841f577 |
| 9. Pro patient record | 472b48b |
| 10. Landing page | f07c3eb |
| 11. Admin specialist queue | 5046e30 |
| 12. Booking link, QR code and flyer builder | 4f0808d |
| Acceptance fixes | 284e660 and the commit that adds this report |

A separate request, a mobile pass over the whole admin console, is in 911837a.

## How it was checked

- A local stack: Postgres, Redis, the API and a production `next build`, with seeded specialist, patient and admin accounts.
- A Playwright script visited every screen in the spec and reported:
  - sideways page scroll;
  - any visible button, input, select, textarea or tab under 44px tall.
- Screenshots at 390px and 1280px were reviewed by eye.
- API unit tests: booking 15, marketing 5, shared marketing helpers 4. All pass.
- Typecheck is clean. Lint has 0 errors; the warnings were already there before this work.

## Acceptance checks (390×844 and 1280×800)

| # | Check | Result |
| --- | --- | --- |
| 1 | No horizontal page scroll on any screen | Pass on every spec screen. Also checked: wallet, exercise library, specialist list, public professionals pages and `/<slug>`. |
| 2 | Every button and input at least 44px | Pass. The final sweep found under-44px controls on three pages outside the numbered sections (library tabs and region pills, specialist-list sort chips and buttons, public discipline pills). These were fixed in 284e660. |
| 3 | Session page works in all three modes; tabs switch panels; chat composer pinned | Checked when section 1 was built (video, audio and chat layouts; Patient / Note / Plan / Chat tabs on phones). |
| 4 | Preview, send to try, feedback, add to plan; patient gets nothing until the plan is sent | Checked in section 1. Trials are stored apart from the plan, and the plan reaches the patient only on Send plan. Section 9 keeps edits local until Save and send. |
| 5 | Booking shows Video, Audio and Chat; Pay visible without scrolling on the summary step | Checked in section 7 (sticky Pay bar on phones, sticky summary on desktop). |
| 6 | Availability allows any mix of Video, Audio and Chat per day | Checked in section 5. |
| 7 | Landing hamburger opens and closes the drawer | Pass: opens; closes with X, an outside tap and Escape. |
| 8 | Admin queue row tap opens the detail page on phones | Checked in section 11. |

Section 12's own checks:

| # | Check | Result |
| --- | --- | --- |
| 1 | A specialist who is not approved cannot open Marketing or make a flyer | Pass. No nav item, the page says it is locked, and the API and flyer route return 403 `NOT_APPROVED`. |
| 2 | Visit a link, book within 30 days: the booking is tagged and the count shows | Pass. Visiting `/tola-physio` set a 30-day httpOnly cookie and counted one visit (a reload did not count again). The patient's booking was saved with `referredBySpecialistId`, and Marketing then showed 1 booking. Local payment setup stops at Paystack (no key), after the row is saved. |
| 3 | Each size renders with the right name, discipline, price and QR; the QR opens the link | Pass. Square (1080²), Story (1080×1920), A5 (1748×2480) and the A5 PDF render in all three templates. The QR in each decodes to `https://rehab360.com.ng/tola-physio`. |
| 4 | No flyer without the photo-consent box | Pass. Continue is disabled, and the API refuses with `PHOTO_CONSENT_REQUIRED`. |
| 5 | No horizontal scroll on Marketing and the flyer builder at 390px | Pass. |

## What was built, by section

### 0. Shared components and shells
- **@physio/ui:** Pill / PillRow / PillGroup, Toggle, Select (min 120px), Stepper, StatusChip, BottomSheet, StickyActionBar, PageHeader, AppBar, BottomTabBar, ContentTabs, ModePicker, ModeChip, SlotGrid, DayStrip and ExerciseRow.
  - BottomSheet: focus trap, Escape, outside tap, drag or swipe to close; a centred dialog from 1024px.
  - Styles are in `mobile.css` and use tokens only.
- **Shell:** pro and patient share one AppShell.
  - Phones, patients: a five-tab bar, with the remaining pages in a "Me" sheet.
  - Phones, specialists: no bottom bar. A menu button in the top bar opens the sidebar as a slide-in panel from the left (every page, name and Sign out). It closes on Escape, a tap outside, or choosing a page, and focus returns to the menu button.
  - Desktop: the 220px sidebar starts at 1024px.
  - Lucide icons at 2px stroke.

### 1. Pro session page
- **Phone:** video, audio and chat layouts with Patient / Note / Plan / Chat tabs.
- **Desktop:** three columns.
- **Plan tab:** preview on every row, tap to edit, add-exercise sheet, preview as patient, and Send plan (separate from signing the note).
- **Try-first:** new ExerciseTrial endpoints and tests. The physio sends an exercise during the session, the patient tries it and gives feedback, and the physio then adjusts it, offers an easier one, or adds it.

### 2. SOAP note
- Inside the pro sidebar shell on desktop; full screen on phones.
- Right column order: outcome measures, next step, sign, save, addendum.
- The addendum is locked until the note is signed.

### 3. Pro dashboard
- Greeting, next session, stats (Wallet from 1024px), Today and notes to sign.

### 4. Pro appointments
- Mode filter pills; every row has an action (Join, Write note or Open).

### 5. Pro availability
- Session length and break pills.
- One card per day on phones, one row per day on desktop.
- Video / Audio / Chat multi-select, saved as one block per mode, or ANY when all three are on.

### 6. Pro profile
- Licence verified chip, grouped About you card and pill groups.
- Sticky Save on phones.
- Text inputs app-wide are 16px and 48px tall.

### 7. Patient booking
- **Phone, three steps:** pick a time, then pick a mode, then review and pay.
- **Desktop:** a sticky summary beside the choices.
- **Prices:** come from a new read-only `GET /booking/quote`, which reuses the booking service's own rates and fee function, so the amount shown is the amount charged.

### 8. Patient dashboard
- Order: greeting, next session (with Join), profile nudge, find a specialist, tasks, streak, my specialists.
- Dates are in Lagos time.

### 9. Pro patient record
- Tabs: Overview, SOAP notes, Program, Intake and Referrals.
- Program reuses the session plan's library and sheets. Edits stay local until Save and send.

### 10. Landing page
- Right-hand drawer, hero with the two spec buttons, an example specialist card, 3-step How it works, What we treat, a specialist waitlist block and an FAQ accordion.

### 11. Admin queue
- Status filters and a list where tapping a row opens the detail page.

### 12. Marketing
- **Public page:** `rehab360.com.ng/<slug>`.
  - The slug can be changed once; reserved words are blocked.
  - A 30-day referral cookie; visit counts.
  - Booking tagging, only when the patient books the specialist whose link they used.
- **Marketing page:** link, Copy, WhatsApp, QR download, stats and recent bookings.
- **Flyer builder:**
  - Three steps on phones, one screen on desktop.
  - Square, Story and A5 sizes; three templates on token colours; four approved headlines.
  - Share, WhatsApp, PNG and an A5 PDF.
  - The flyer uses only verified profile fields and the live first-consult price.
- **Photo:**
  - Needs an explicit ownership and consent tick.
  - The browser crops it to a square, scales it down and re-encodes it, which strips EXIF data.
- **Own-referral commission:** a new admin pilot setting, off by default. When off, or when empty, the normal commission applies; no rate is hard-coded.

### Acceptance fixes
- **44px targets:** on the exercise library, the patient specialist list and the public professionals list.
- **Express and follow-up booking:** they hard-coded their prices and service fee. During the pilot they showed a ₦500 fee where the booking charges ₦250. They now read `GET /booking/quote`.
- **Specialist list:** the first-consult price uses the shared constant.
- **Public professional page (`/professionals/[id]`):** it showed "₦[price] per session" whenever a profile had no rate, and four made-up "next open times".
  - It now shows the first-consult price the booking charges.
  - The made-up times are replaced with "You will see this specialist's open times when you book."
  - This page is not in the spec; I changed it only because it showed patients false information.

## Skipped, and why

- **"Physio recruits physio" referral link:** out of scope in the spec; not built.
- **45 and 60 minute sessions:** shown but disabled, because pilot sessions are capped at `MAX_SESSION_MIN` = 30 in the shared policy and the API. Enabling them is a pricing and policy change.
- **Struck-through taken slots in booking:** the slots API returns only free times, so there is nothing to strike through without a backend change.
- **"Sent 7 Dec" chip on the patient record's program:** the Program model has no sent date. The chip shows Saved or Unsaved changes instead.
- **Photo crop adjust handle:** the crop is an automatic centre square. The spec did not ask for an adjust step, and adding one would be a new feature.
- **Flyer file cleanup job:** files older than 30 days are deleted when the specialist saves their next flyer. There is no scheduled job; adding one is infrastructure work outside the UI spec.

## Unclear or needing a decision

1. **Advertising rules.** The regulator's (MRTB) rules on specialists advertising are not confirmed. Flyer headlines are a fixed list of four, and flyers show only verified fields, but someone should check the wording.
2. **Exercise review is inconsistent in the API.** Adding an item to an existing program (`POST /programs/:id/items`) refuses exercises without clinical review. Creating a program from a session (`POST /programs`) does not check.
   - So the patient-record library is limited to reviewed exercises, and locally none are reviewed yet, so it is empty.
   - The backend rule was not changed.
3. **Video add-on.** The fee function supports a video add-on, but `book()` never asks for it, so no add-on is charged. The booking screens show what is actually charged (no add-on). Decide whether the add-on should be charged.
4. **Where the exercise-plan components live.** The spec lists ExerciseLibrary, ExercisePreview and ExerciseEditSheet under `@physio/ui`. They are in `apps/web/src/components/exercise-plan` because they call the app's API and hooks; `@physio/ui` has no data layer. ExerciseRow is in `@physio/ui`.
5. **ExerciseTrial table name.** The model is `ExerciseTrial` but its table is `SessionExercise` (`@@map`), to match the existing naming. Rename it if the team prefers.
6. **"Try an easier version"** is read as "show library exercises of lower difficulty for the same body region". The spec did not define it.
7. **Wording kept from earlier work instead of the mockups:**
   - Triage labels on the session page.
   - "Start my intake" instead of "Help me choose".
   - Multi-discipline landing copy instead of the mockup's physio-only text.
8. **Session page Refer** opens in a bottom sheet rather than inline. Confirm this matches the intended design.
9. **Landing FAQ** answers restate only the Terms of Use and Privacy Policy. Claims in the mockup that the legal text does not support were left out: "200 sessions", "December–March" and "PCI-compliant".
10. **Prosthetics and orthotics copy** no longer mentions fittings, because the Terms say the pilot provides no in-person or device services.
11. **Admin tables on phones.** They become label/value cards using a small helper that copies each column header onto its cells. Tailwind colour names now point at the existing tokens; previously some resolved to nothing.
12. **Booking attribution:** a booking is tagged only when the patient books the specialist whose link they used within 30 days. A link visit counts once per visitor per 30 days.

## Deploying

- **Database:** run `prisma migrate deploy` to apply `20261213000000_marketing_links_flyers`. It adds:
  - the slug, consent and referral fields;
  - the `LinkVisit` and `Flyer` tables;
  - the own-referral commission settings.
- **Optional environment variables:**
  - `NEXT_PUBLIC_PILOT_WHATSAPP_URL`, for the landing waitlist button. Without it, the button goes to specialist sign-up.
  - `BLOB_READ_WRITE_TOKEN`, so saved flyers are stored in Vercel Blob. Without it, flyers still download and share, but no file copy is kept.
- **Fonts:** the flyer route bundles its fonts from `apps/web/src/assets/fonts` (Figtree and a one-glyph Noto Sans subset for ₦, both under the OFL licence). `next.config.mjs` traces them into the `/api/flyer` function.
