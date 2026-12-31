import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Banknote, Briefcase, CircleAlert, Images, MapPin, Route } from "lucide-react";
import { GatedContact } from "@/components/gated-contact";
import { ReviewsSection } from "@/components/reviews";
import { RatingLine } from "@/components/stars";
import { PortfolioGrid, ProfileShell } from "@/components/profile";
import { Avatar, Fact, Panel, VerifiedBadge } from "@/components/ui";
import { ProfileSkeleton } from "@/components/profile-skeleton";
import { formatRate } from "@/lib/rates";
import { locationHref, parseLocation } from "@/lib/search-params";
import { prisma } from "@/server/db/prisma";
import { reviewsFor } from "@/server/reviews";
import { resolvePoint } from "@/server/lookups";
import { artisanDistanceKm } from "@/server/search/artisans";
import { publicUrl } from "@/server/storage/r2";

export default function ArtisanProfilePage(props: PageProps<"/artisans/[id]">) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <Profile {...props} />
    </Suspense>
  );
}

async function Profile({ params, searchParams }: PageProps<"/artisans/[id]">) {
  const [{ id }, raw] = await Promise.all([params, searchParams]);
  const loc = parseLocation(raw);

  const artisan = await prisma().artisanProfile.findFirst({
    where: { id, user: { status: "ACTIVE" } },
    select: {
      id: true, userId: true, bio: true, yearsExperience: true, rateType: true, rateKobo: true, serviceRadiusKm: true,
      isAvailable: true, verificationStatus: true,
      primaryTrade: { select: { name: true } },
      skills: { select: { name: true }, orderBy: { name: "asc" } },
      portfolio: { orderBy: { createdAt: "desc" }, take: 12, select: { id: true, title: true, imageKeys: true, locationText: true } },
      user: { select: { fullName: true, avatarKey: true, lga: { select: { name: true } }, state: { select: { name: true } } } },
    },
  });
  if (!artisan) notFound();

  const reviews = await reviewsFor(artisan.userId);
  const distanceKm = await artisanDistanceKm(artisan.id, await resolvePoint(loc));
  const name = artisan.user.fullName ?? "Artisan";
  const area = [artisan.user.lga?.name, artisan.user.state?.name].filter(Boolean).join(", ");
  const verified = artisan.verificationStatus === "VERIFIED";
  const first = name.split(" ")[0];

  return (
    <ProfileShell
      back={{ href: locationHref("/artisans", loc), label: "Back to artisans" }}
      avatar={<Avatar name={name} src={artisan.user.avatarKey ? publicUrl(artisan.user.avatarKey) : null} size="xl" />}
      title={name}
      badges={verified && <VerifiedBadge />}
      subtitle={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <RatingLine avg={reviews.avg} count={reviews.count} />
          <span className="font-semibold text-brand-700">{artisan.primaryTrade.name}</span>
          {area && (
            <Fact icon={MapPin} className="text-sm text-stone-600">
              {area}{distanceKm != null ? ` · about ${distanceKm} km from you` : ""}
            </Fact>
          )}
          {artisan.isAvailable && (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Taking jobs
            </span>
          )}
        </div>
      }
      notice={
        !artisan.isAvailable && (
          <p className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <CircleAlert className="h-4 w-4 shrink-0" /> {first} isn&apos;t taking new jobs right now.
          </p>
        )
      }
      stats={[
        { icon: Banknote, label: "Rate", value: formatRate(artisan.rateType, artisan.rateKobo).replace("From ", "from ") },
        { icon: Briefcase, label: "Experience", value: artisan.yearsExperience != null ? `${artisan.yearsExperience} years` : "Not given" },
        { icon: Route, label: "Travels up to", value: `${artisan.serviceRadiusKm} km` },
        { icon: Images, label: "Work photos", value: artisan.portfolio.length || "None yet" },
      ]}
      contact={
        <Suspense fallback={<div className="h-24 animate-pulse rounded-xl bg-sand" />}>
          <GatedContact
            bookable
            userId={artisan.userId}
            name={first}
            nextPath={`/artisans/${artisan.id}`}
            whatsappText={`Hello ${first}, I found you on Xera and need a ${artisan.primaryTrade.name.toLowerCase()} job done.`}
          />
        </Suspense>
      }
    >
      {(artisan.bio || artisan.skills.length > 0) && (
        <Panel title="About">
          {artisan.bio && <p className="mt-3 leading-relaxed whitespace-pre-line text-stone-700">{artisan.bio}</p>}
          {artisan.skills.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Also does</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {artisan.skills.map((s) => <span key={s.name} className="chip">{s.name}</span>)}
              </div>
            </div>
          )}
        </Panel>
      )}
      <Panel title="Past work">
        <PortfolioGrid items={artisan.portfolio} emptyText={`${first} hasn't added work photos yet.`} imageUrl={publicUrl} />
      </Panel>
      <Panel title="Reviews" id="reviews" className="scroll-mt-24">
        <ReviewsSection data={reviews} subjectName={name} emptyText="No reviews yet. Reviews come from customers who booked through Xera." />
      </Panel>
    </ProfileShell>
  );
}
