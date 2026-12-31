# Xera mobile design

Every screen follows [the UI/UX laws](../docs/UX-LAWS.md) and passes its checklist before it's done.
The web app has a different look ([docs/DESIGN.md](../docs/DESIGN.md)) but the same laws.

## Direction
Friendly and trustworthy, for Nigerians hiring trades and buying materials (Xera brand colours: deep blue, mid blue, light blue, warm yellow, beige, sage):
- **Plain white background** on every screen. No tinted washes behind content.
- **All listing cards (artisans, contractors, products, vendor stores): square edges, flat (border, no shadow), very small gaps (4 pt, `space.xs`).** They read as one tight catalogue.
- Other panels (booking details, profile, settings groups): rounded white cards (radius 16–20).
- Warm yellow (`color.accent`, `gradient.accent`) for the **one** primary action per screen, always with deep-blue (`ink`) text (law 10).
- Mid blue (`color.brand`, `gradient.brand`) for links, selected states, badges, price pills, avatars and the promo banner, with white text.
- Beige and sage for soft status pills, with ink text.
- Pill-shaped chips, search bar and buttons. Ionicons outline icons only (law 8).

## Tokens (`src/theme.ts`)
`color`, `gradient`, `space` (4-pt scale), `font`, `radius`, `shadow`, `HIT` (44). Screens use tokens only, never raw values (law 15).

## Components (`src/components/ui`) — screens import from `@/components/ui`
| Need | Use |
|---|---|
| Text | `T` (hero, display, heading, title, body, strong, small, caption, eyebrow, label) |
| Page shell / top bar | `Screen`, `TopBar` |
| Actions | `Button` (primary, dark, outline, soft, ghost, danger), `IconButton`, `SocialButton` |
| Inputs | `Field` (icon, password eye, error; `tone="dark"` = underline on deep blue), `SearchBar` (filter button), `Chip`/`ChipRow`, `Segmented` (`tone="dark"`), `CodeInput` |
| Groups | `Card`, `Section` ("See all"), `ListGroup`/`ListRow`, `Divider`, `DividerText` |
| Status | `Badge`, `Rating`, `PricePill`, `Notice`, `PagerDots`, `StepProgress` |
| States | `Loading`, `Skeleton`, `EmptyState`, `ErrorState`, `SignInPrompt` |
| Brand | `Logo`, `LogoMark`, `Avatar` |

Listing cards (`src/components/cards.tsx`, all square per the rule above): `ArtisanTile`/`ContractorTile`/`ProductTile` for shelves, `ArtisanRow`/`ContractorRow`/`ProductRow` for result lists, `PromoCarousel`, `Shelf`.

## Sign-in screen
White top with the logo, a deep-blue (`ink`) panel below; the two meet in one curve (`radius.curve`). Inside the panel: a dark `Segmented` (Sign in / Sign up), `Field tone="dark"` underline fields, the yellow primary button, then `DividerText tone="dark"` and the white Google button. Text on the panel uses the `onDark*` colours.

## Motion
`Segmented` toggles slide and bounce into place (`BOUNCE` spring). The sign-in logo drops in with a bounce and hops when you switch tabs. Every animation is skipped when the phone asks for reduced motion.

## Profile tab: one look per role (`src/components/profile-hero.tsx`)
| Role | Header | Shows | Shortcuts |
|---|---|---|---|
| Customer | warm beige, home icon, round avatar | open job posts, active bookings, completed | Post a job, my job posts, bookings, saved |
| Artisan | mid blue, hammer icon, round avatar | trade, years, taking work or not, rating, rate, travel distance; requests, quotes waiting, jobs done | jobs for you, my quotes, bookings, public profile |
| Contractor | deep blue, building icon, square logo | team, years, states, trades, projects shown; quotes waiting, active projects, open job posts | jobs for you, my quotes, projects, company page |
| Vendor | warm yellow, storefront icon, square logo | type, delivers or pick-up; products, stores, people watching prices | products, storefront, customer messages |

Numbers come from `GET /api/v1/me/profile` and are real counts. A pro who hasn't finished their profile keeps their role's look with a "Finish your profile" card.

## Rules
- One primary button per screen, at the bottom within thumb reach (laws 3, 10).
- Multi-step flows show `StepProgress` and one decision per step (laws 2, 4, 16).
- Every list has loading, empty and error states (law 14).
- Flows end on a success state with a next step (law 12).
- No made-up stats, reviews or testimonials.
