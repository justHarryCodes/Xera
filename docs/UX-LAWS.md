# Xera UI/UX laws

These 20 laws guide every screen we design, on the **web app** (`src/`) and the **mobile app** (`mobile/`).
Each design doc links here:
- Web: [docs/DESIGN.md](DESIGN.md)
- Mobile: [mobile/DESIGN.md](../mobile/DESIGN.md)

**How to use them:** treat them as guidelines, not rigid rules. Every UI change is checked against the
checklist at the bottom before it counts as done. If a change breaks a law on purpose, write down why
in the pull request.

| # | Law | What it means | How Xera applies it |
|---|---|---|---|
| 1 | **Jakob's law** | People expect your product to work like the apps they already use. | Logo top left, search near the top, bell top right, bottom tab bar on mobile, cart/compare where shopping apps put them. Use the platform's back gestures and native tabs. |
| 2 | **Hick's law** | More choices mean slower decisions. | At most 5 tabs. One choice per onboarding step. Filters sit behind a filter button, not all on screen. Long lists of trades and categories are grouped. |
| 3 | **Fitts's law** | Important targets should be big and easy to reach. | Touch targets at least 44×44 pt (`HIT` token). Primary buttons are full-width and 50–56 pt tall, placed at the bottom within thumb reach. |
| 4 | **Miller's law** | Don't overload short-term memory. | Long forms are split into steps (role setup, booking). Cards show 3–4 facts, not every field. |
| 5 | **Law of proximity** | Things close together read as related. | Name, rating and price sit together on a card. The gap between groups (16–24) is bigger than the gap inside a group (4–8). |
| 6 | **Law of similarity** | Things that look alike read as related. | One `Button` component, one primary style everywhere. One `Chip` style for every filter. One icon set (Ionicons on mobile). |
| 7 | **Law of common region** | Things inside one boundary read as a group. | Related facts share one card or one `ListGroup`. Settings rows are grouped in rounded panels. |
| 8 | **Law of Prägnanz** | People read complex shapes in the simplest way. | Simple outline icons, plain shapes, no decoration that doesn't carry meaning. |
| 9 | **Law of uniform connectedness** | Visually connected things read as related. | Step bars connect onboarding steps. Booking status shows as one connected timeline. |
| 10 | **Von Restorff effect** | The thing that stands out is remembered. | Exactly one primary (yellow) action per screen. Everything else is outline, soft or ghost. |
| 11 | **Serial position effect** | People remember the first and last items best. | Home and Account are the first and last tabs. The most important action is first or last in a list, never buried in the middle. |
| 12 | **Peak–end rule** | People judge an experience by its best moment and its end. | Clear, warm success screens after sign-up, booking and review. Never end a flow on a bare redirect. |
| 13 | **Tesler's law** | Some complexity can't be removed; the system should carry it. | Distance, price comparison and location are worked out for the user. Their area is detected or picked once and remembered. |
| 14 | **Doherty threshold** | Feedback under ~400 ms keeps people productive. | Every tap gets a pressed state. Loading uses skeletons or spinners straight away. Buttons show a spinner while busy. |
| 15 | **Aesthetic–usability effect** | Good-looking interfaces feel easier to use. | Consistent type ramp, spacing scale and colour tokens. No hard-coded values in screens. |
| 16 | **Goal-gradient effect** | People speed up as they near a goal. | "Step 2 of 4" progress on onboarding and booking. The bar fills as they go. |
| 17 | **Zeigarnik effect** | Unfinished tasks stay on people's minds. | Unfinished setup shows a "Finish setting up" card with progress until done. |
| 18 | **Postel's law** | Be liberal in what you accept. | Phone numbers accept spaces, dashes, +234 or 0. Emails are trimmed and lower-cased. Codes accept paste. Prices accept commas. |
| 19 | **Occam's razor** | When two solutions work, choose the simpler. | No extra screens or controls without a user need. Prefer one clear screen over a clever one. |
| 20 | **Pareto principle (80/20)** | A few features carry most of the value. | Search near me, compare prices, book and chat come first in navigation and on Home. Rare actions live in Account. |

## Checklist for every UI change

Run through this before calling any screen done (web or mobile):

- [ ] **Familiar** (1): standard placement for logo, search, back, tabs, notifications.
- [ ] **Few choices** (2, 4, 19): one decision per step; long forms split; nothing on screen without a reason.
- [ ] **Reachable** (3): every target is at least 44×44; the main action is large and near the thumb.
- [ ] **Grouped** (5, 7, 9): related things sit together, share a card, or are visibly connected.
- [ ] **Consistent** (6, 8, 15): only shared components and design tokens; no one-off styles or raw colours.
- [ ] **One hero** (10, 11): exactly one primary action, placed first or last.
- [ ] **Fast feedback** (14): pressed, loading, success and error states all exist.
- [ ] **Progress shown** (16, 17): multi-step flows show "step X of Y"; unfinished work is surfaced.
- [ ] **Good ending** (12): flows finish on a clear success state with a next step.
- [ ] **Forgiving input** (18): inputs accept common formats and explain errors in plain words.
- [ ] **System does the work** (13): we compute what we can instead of asking.
- [ ] **Focus on the 20%** (20): the most-used features are the easiest to find.
