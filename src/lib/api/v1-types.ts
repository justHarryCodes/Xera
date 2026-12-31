/**
 * Xera public API v1: request/response shapes.
 *
 * Pure types with no imports, so the mobile app can `import type` this file
 * straight from the web repo (see mobile/tsconfig.json "@xera/api").
 * Type-only imports are erased at build time, so nothing here ships to the phone.
 *
 * Every response is `{ data: T }` on success or `{ error: { code, message } }` on failure.
 * Money is in kobo (₦1 = 100 kobo). Distances are km. Dates are ISO strings.
 */

export type ApiOk<T> = { data: T };
export type ApiErr = { error: { code: string; message: string; retryAfterSeconds?: number; attemptsLeft?: number } };
export type ApiResponse<T> = ApiOk<T> | ApiErr;

export type Role = "CLIENT" | "CONTRACTOR" | "ARTISAN" | "VENDOR" | "ADMIN";
export type Unit = "PIECE" | "BAG" | "TON" | "SQUARE_METRE" | "METRE" | "LENGTH" | "LITRE" | "GALLON" | "CARTON" | "SET" | "TRIP";
export type RateType = "DAILY" | "PER_JOB" | "NEGOTIABLE";

/** Where to search from: a GPS point or an LGA (local government area). */
export type AreaQuery = { lat?: number; lng?: number; lga?: number };
export type Page<T> = { items: T[]; total: number; page: number; pageSize: number };

/* ── Auth ── */
/* ── Accounts: email + password, a one-time email code at sign-up, or Google ── */
/** POST /auth/signup. A code is emailed (the answer is the same if the email already has an account). */
export type SignUpBody = { email: string; password: string };
/** Keep `signupId` in memory and send it back with the code. */
export type SignUpData = { expiresInSeconds: number; signupId: string };
/** POST /auth/signup/verify */
export type SignUpVerifyBody = { email: string; code: string; signupId: string };
/** POST /auth/login */
export type SignInBody = { email: string; password: string };
/** POST /auth/password/forgot: emails a reset code if the account exists (same answer either way). */
export type ForgotBody = { email: string };
export type CodeSentData = { expiresInSeconds: number };
/** POST /auth/password/reset: signs out every other device. */
export type ResetBody = { email: string; code: string; password: string };
/**
 * Google: open `${API_URL}/api/auth/google?app=<redirect>&challenge=<base64url SHA-256 of verifier>`
 * in the system browser; it returns to <redirect>?code=… (or ?error=…). Then POST /auth/google/exchange.
 */
export type GoogleExchangeBody = { code: string; verifier: string };
/** Every sign-in returns this. Store `token` in secure storage; send it as `Authorization: Bearer <token>`. Valid 30 days, renewed on use. */
export type AuthData = { token: string; user: Me };

export type Me = {
  id: string;
  email: string;
  fullName: string | null;
  role: Role | null; // null → still has to pick a role: POST /onboarding
  counts: { messages: number; notifications: number; bookings: number };
};

/* ── Profile tab: different for each role (GET /me/profile). Every number is a real count. ── */
type ProfileBase = { since: string };
export type ProfileSummary =
  | (ProfileBase & { kind: "client"; stats: { jobs: number; active: number; done: number } })
  | (ProfileBase & {
    kind: "artisan"; profileId: string; trade: string; verified: boolean; available: boolean; years: number | null; radiusKm: number;
    skills: number; portfolio: number; rate: { kobo: number; per: string } | null; rating: { avg: number; count: number } | null;
    stats: { requests: number; quotes: number; done: number };
  })
  | (ProfileBase & {
    kind: "contractor"; profileId: string; company: string; logoUrl: string | null; verified: boolean; teamSize: number | null; years: number | null;
    states: number; trades: string[]; portfolio: number; rating: { avg: number; count: number } | null;
    stats: { quotes: number; active: number; jobs: number };
  })
  | (ProfileBase & { kind: "incomplete"; role: "artisan" | "contractor" | "vendor" }) // a pro who hasn't finished their profile yet
  | (ProfileBase & {
    kind: "vendor"; profileId: string; business: string; type: string; logoUrl: string | null; verified: boolean; delivers: boolean;
    stats: { products: number; stores: number; watchers: number };
  });

/* ── Lookups (pickers) ── */
export type Lookups = {
  states: { id: number; name: string; lgas: { id: number; name: string }[] }[];
  trades: { id: number; name: string; parentId: number | null }[];
  categories: { id: number; name: string; parentId: number | null }[];
};

/* ── Listings ── */
export type ArtisanCard = {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  trade: string;
  skills: string[];
  rateType: string;
  rateKobo: number | null;
  yearsExperience: number | null;
  verified: boolean;
  area: string | null;
  distanceKm: number | null;
  ratingAvg: number | null;
  ratingCount: number;
};

export type ContractorCard = {
  id: string;
  companyName: string;
  logoUrl: string | null;
  coverUrl: string | null;
  services: string[];
  states: string[];
  yearsExperience: number | null;
  verified: boolean;
  area: string | null;
  distanceKm: number | null;
  ratingAvg: number | null;
  ratingCount: number;
};

export type ProductCard = {
  productId: string;
  name: string;
  brand: string | null;
  unit: Unit;
  imageUrl: string | null;
  category: string;
  priceKobo: number;
  storeName: string;
  vendorName: string;
  vendorVerified: boolean;
  offersDelivery: boolean;
  distanceKm: number;
  otherStores: number;
};

export type DiscoverData = {
  area: string | null; // "Surulere, Lagos", or null when no area was sent
  artisans: ArtisanCard[];
  contractors: ContractorCard[];
  products: ProductCard[];
};

export type ArtisanDetail = CompareArtisan & { bio: string | null };

export type StoreOffer = {
  storeId: string;
  storeName: string;
  address: string;
  phone: string | null;
  offersDelivery: boolean;
  deliveryRadiusKm: number | null;
  inStock: boolean;
  priceKobo: number;
  lat: number;
  lng: number;
  distanceKm: number | null;
};

export type PriceOffer = {
  id: string;
  name: string;
  brand: string | null;
  vendorName: string;
  vendorVerified: boolean;
  priceKobo: number;
  storesInStock: number;
  delivers: boolean;
  nearestStore: string | null;
  distanceKm: number | null;
};

export type ProductDetail = {
  id: string;
  name: string;
  brand: string | null;
  description: string | null;
  unit: Unit;
  priceKobo: number;
  imageUrls: string[];
  category: string;
  vendor: { id: string; userId: string; name: string; verified: boolean }; // userId → POST /conversations
  stores: StoreOffer[];
  /** Same category and unit from every seller, cheapest first (includes this product). */
  offers: PriceOffer[];
};

/* ── Compare ── */
export type CompareProduct = {
  id: string;
  name: string;
  brand: string | null;
  unit: Unit;
  category: string;
  imageUrl: string | null;
  vendorId: string;
  vendorName: string;
  vendorVerified: boolean;
  ratingAvg: number | null;
  ratingCount: number;
  priceKobo: number | null;
  listPriceKobo: number;
  storesInStock: number;
  delivers: boolean;
  nearestStore: string | null;
  distanceKm: number | null;
};

export type CompareArtisan = {
  id: string;
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  trade: string;
  skills: string[];
  rateType: string;
  rateKobo: number | null;
  yearsExperience: number | null;
  verified: boolean;
  available: boolean;
  ratingAvg: number | null;
  ratingCount: number;
  completedJobs: number;
  portfolioCount: number;
  area: string | null;
  serviceRadiusKm: number;
  distanceKm: number | null;
};

export type CompareData = { products: CompareProduct[]; artisans: CompareArtisan[] };

/* ── Messages ── */
export type Conversation = {
  id: string;
  otherId: string;
  otherName: string | null;
  otherAvatarUrl: string | null;
  otherRole: string | null;
  lastBody: string | null;
  lastSenderId: string | null;
  lastMessageAt: string;
  unread: number;
};

export type Message = { id: string; senderId: string; body: string; kind: string; bookingId: string | null; createdAt: string };
export type Thread = {
  id: string;
  other: { id: string; name: string; avatarUrl: string | null; role: string | null; profileHref: string | null };
  messages: Message[];
};
export type SendMessageBody = { body: string };

/* ── Notifications ── */
export type NotificationItem = {
  id: string;
  kind: "MESSAGE" | "BOOKING" | "REVIEW" | "OPPORTUNITY" | "QUOTE" | "PRICE_DROP" | "CHEAPER_NEARBY";
  title: string;
  body: string | null;
  href: string; // web path; the app maps known ones to screens
  readAt: string | null;
  createdAt: string;
};

/* ── Bookings ── */
export type BookingSide = "client" | "provider";
export type BookingItem = {
  id: string;
  status: string;
  title: string;
  otherName: string;
  area: string | null;
  preferredDate: string | null;
  budgetKobo: number | null;
  createdAt: string;
};

/* ── Booking a pro ── */
/** GET /providers/{userId}: who you're about to book (artisan or contractor). */
export type BookingProvider = { id: string; kind: "artisan" | "contractor"; name: string; avatarUrl: string | null; subtitle: string };

/** POST /bookings. `preferredDate` is YYYY-MM-DD (today or later, Lagos time). Budget in whole naira. */
export type CreateBookingBody = {
  providerId: string; // the pro's user id (ArtisanDetail.userId)
  title: string; // 4–80 chars
  details: string; // 10–2000 chars
  preferredDate: string;
  stateId: number;
  lgaId: number;
  address?: string;
  budgetNaira?: number;
};

/** POST /jobs: one job post that pros in that trade and area are told about. Customers and contractors only. */
export type CreateJobBody = {
  tradeId: number;
  title: string; // 4–80 chars
  details: string; // 10–2000 chars
  stateId: number;
  lgaId: number;
  budgetNaira?: number;
  start?: JobStart;
  materials?: JobMaterials;
  siteVisit?: boolean;
  photoKeys?: string[]; // from POST /uploads (kind "job"), at most 6
};
export type JobPosted = { id: string; title: string; tradeName: string; lgaName: string };

export type JobStatus = "OPEN" | "CLOSED" | "HIRED" | "REMOVED";
export type JobStart = "ASAP" | "THIS_WEEK" | "THIS_MONTH" | "FLEXIBLE";
export type JobMaterials = "CUSTOMER" | "PRO" | "DISCUSS";
export type QuoteStatus = "SENT" | "VIEWED" | "SHORTLISTED" | "DECLINED" | "ACCEPTED" | "WITHDRAWN";
export type ReportReason = "SPAM" | "SCAM" | "WRONG_INFO" | "OFFENSIVE" | "OTHER";

/** A job in a list. Never names who posted it. `km` is set when a place was given. */
export type JobItem = {
  id: string; title: string; details: string; trade: string; area: string; status: JobStatus;
  budgetKobo: number | null; createdAt: string; expiresAt: string; km: number | null;
  start: JobStart; materials: JobMaterials; siteVisit: boolean; photoUrls: string[];
  quoteCount: number; saved: boolean; notified?: number; // notified: the poster's own posts only
};
/**
 * GET /jobs: `view=near` (anyone; nearest to lat/lng or lga first; filters q, trade, radius, min, max, posted),
 * `matched` (pros: my trade near me), `mine` (my posts), `saved` (my saved jobs).
 */
export type JobView = "near" | "matched" | "mine" | "saved";

export type PosterStats = { memberSince: string | null; emailVerified: boolean; jobsPosted: number; hires: number; completedBookings: number };
export type QuoteItem = { id: string; priceKobo: number; startDate: string; note: string; status: QuoteStatus; createdAt: string; updatedAt: string; bookingId: string | null };
export type QuotePro = { id: string; name: string; avatarUrl: string | null; subtitle: string; verified: boolean; years: number | null; rating: number | null; reviews: number; profile: { kind: "artisan" | "contractor"; id: string } | null };
export type QuoteForPoster = QuoteItem & { pro: QuotePro };

/**
 * GET /jobs/:id. Visitors get no poster details (poster, posterId, stats are null) and sign in to reply.
 * `quotes` is set for the poster only; `myQuote` for pros. `edit` (the raw fields) for the poster only.
 */
export type JobDetail = JobItem & {
  poster: string | null; posterId: string | null; posterAvatarUrl: string | null; stats: PosterStats | null;
  mine: boolean; canQuote: boolean; reported: boolean; myQuote: QuoteItem | null; quotes: QuoteForPoster[] | null;
  similar: JobItem[];
  edit: (CreateJobBody & { photoKeys: string[] }) | null;
};

/** POST /jobs/:id/quotes: send or update my quote. */
export type QuoteBody = { priceNaira: number; startDate: string; note: string };
/** POST /quotes/:id: the poster shortlists, declines or accepts; the pro withdraws. Accept returns the booking. */
export type QuoteActionBody = { action: "shortlist" | "decline" | "accept" | "withdraw" };
export type QuoteActionResult = { bookingId: string | null };
/** GET /quotes: my quotes as a pro. */
export type MyQuoteItem = { id: string; priceKobo: number; startDate: string; status: QuoteStatus; updatedAt: string; bookingId: string | null; job: { id: string; title: string; status: JobStatus; trade: string; area: string } };

/** POST /jobs/:id/report */
export type ReportBody = { reason: ReportReason; note?: string };

/** GET/POST /job-alerts, DELETE /job-alerts/:id: saved searches that alert me about new posts. */
export type JobAlertItem = { id: string; label: string; createdAt: string };
export type JobAlertBody = { q?: string; tradeId?: number; lgaId?: number; radiusKm?: number; minBudgetKobo?: number };

/** POST /uploads: a presigned PUT for one image (kind "job" for job photos). */
export type UploadBody = { kind: "job" | "avatar"; contentType: "image/jpeg" | "image/png" | "image/webp"; size: number };
export type UploadTicket = { uploadUrl: string; key: string; publicUrl: string };

export type BookingStatus = "REQUESTED" | "ACCEPTED" | "DECLINED" | "CANCELLED" | "COMPLETED";
export type BookingAction = "accept" | "decline" | "cancel" | "complete";

/** GET /bookings/{id}. `actions` are what *you* can do now; decline/cancel take an optional reason. */
export type BookingDetail = {
  id: string;
  side: BookingSide;
  status: BookingStatus;
  statusLabel: string;
  title: string;
  details: string;
  preferredDate: string | null;
  address: string | null;
  area: string; // "Surulere, Lagos"
  budgetKobo: number | null;
  reason: string | null; // why it was declined or cancelled
  createdAt: string;
  client: { id: string; name: string; avatarUrl: string | null };
  provider: { id: string; name: string; avatarUrl: string | null; subtitle: string } | null;
  conversationId: string | null;
  actions: BookingAction[];
  canReview: boolean;
  review: { rating: number; body: string | null; reply: string | null; createdAt: string } | null;
};

/** POST /bookings/{id} */
export type BookingActionBody = { action: BookingAction; reason?: string };
/** POST /bookings/{id}/review (client only, after COMPLETED, once). */
export type ReviewBody = { rating: 1 | 2 | 3 | 4 | 5; body?: string };

/* ── Starting a chat ── */
/** POST /conversations: open (or create) the conversation with another member. */
export type StartConversationBody = { userId: string };
export type StartConversationData = { id: string };

/* ── Onboarding (POST /onboarding, once, right after the first sign-in) ── */
type OnboardingCommon = { fullName: string; phone: string; stateId: number; lgaId: number; lat?: number; lng?: number };
export type OnboardingBody =
  | ({ role: "CLIENT" } & OnboardingCommon)
  | ({ role: "ARTISAN"; primaryTradeId: number; skillIds?: number[]; yearsExperience?: number; rateType: RateType; rateNaira?: number; serviceRadiusKm: number } & OnboardingCommon)
  | ({ role: "CONTRACTOR"; companyName: string; cacNumber?: string; yearsExperience?: number; tradeIds: number[]; serviceStateIds?: number[] } & OnboardingCommon)
  | ({ role: "VENDOR"; businessName: string; businessType: "RETAILER" | "WHOLESALER" | "MANUFACTURER"; cacNumber?: string; categoryIds: number[]; storeName: string; storeAddress: string; offersDelivery: boolean; deliveryRadiusKm?: number } & OnboardingCommon);
