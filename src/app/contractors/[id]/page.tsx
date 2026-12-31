import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Briefcase, FileBadge, Globe2, MapPin, Users, Wrench } from "lucide-react";
import { GatedContact } from "@/components/gated-contact";
import { ReviewsSection } from "@/components/reviews";
import { RatingLine } from "@/components/stars";
import { PortfolioGrid, ProfileShell } from "@/components/profile";
import { ProfileSkeleton } from "@/components/profile-skeleton";
import { Avatar, Fact, Panel, VerifiedBadge } from "@/components/ui";
import { locationHref, parseLocation } from "@/lib/search-params";
import { prisma } from "@/server/db/prisma";
import { reviewsFor } from "@/server/reviews";
import { resolvePoint } from "@/server/lookups";
import { contractorDistanceKm } from "@/server/search/contractors";
import { publicUrl } from "@/server/storage/r2";

export default function ContractorProfilePage(props: PageProps<"/contractors/[id]">) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <Profile {...props} />
    </Suspense>
  );
}

async function Profile({ params, searchParams }: PageProps<"/contractors/[id]">) {
  const [{ id }, raw] = await Promise.all([params, searchParams]);
  const loc = parseLocation(raw);

  const c = await prisma().contractorProfile.findFirst({
    where: { id, user: { status: "ACTIVE" } },
    select: {
      id: true, userId: true, companyName: true, cacNumber: true, bio: true, yearsExperience: true, teamSize: true,
      logoKey: true, serviceStateIds: true, verificationStatus: true,
      trades: { select: { name: true }, orderBy: { name: "asc" } },
      portfolio: { orderBy: { createdAt: "desc" }, take: 12, select: { id: true, title: true, imageKeys: true, locationText: true } },
      user: { select: { fullName: true, lga: { select: { name: true } }, state: { select: { name: true } } } },
    },
  });
  if (!c) notFound();

  const [states, distanceKm] = await Promise.all([
    prisma().state.findMany({ where: { id: { in: c.serviceStateIds } }, orderBy: { name: "asc" }, select: { name: true } }),
    contractorDistanceKm(c.id, await resolvePoint(loc)),
  ]);
  const reviews = await reviewsFor(c.userId);
  const office = [c.user.lga?.name, c.user.state?.name].filter(Boolean).join(", ");
  const verified = c.verificationStatus === "VERIFIED";
  const contactName = c.user.fullName ?? c.companyName;

  return (
    <ProfileShell
      back={{ href: locationHref("/contractors", loc), label: "Back to contractors" }}
      avatar={<Avatar name={c.companyName} src={c.logoKey ? publicUrl(c.logoKey) : null} size="xl" square />}
      square
      title={c.companyName}
      badges={verified && <VerifiedBadge />}
      subtitle={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600">
          <RatingLine avg={reviews.avg} count={reviews.count} />
          {office && (
            <Fact icon={MapPin}>
              Office in {office}{distanceKm != null ? ` · about ${distanceKm} km from you` : ""}
            </Fact>
          )}
          {/* Self-declared until verification: shown as given, not as checked. */}
          {c.cacNumber && <Fact icon={FileBadge}>CAC {c.cacNumber}{verified ? "" : " (not yet checked)"}</Fact>}
        </div>
      }
      stats={[
        { icon: Briefcase, label: "Experience", value: c.yearsExperience != null ? `${c.yearsExperience} years` : "Not given" },
        { icon: Users, label: "Team", value: c.teamSize != null ? `${c.teamSize} people` : "Not given" },
        { icon: Wrench, label: "Services", value: c.trades.length },
        { icon: Globe2, label: "States", value: states.length },
      ]}
      contact={
        <Suspense fallback={<div className="h-24 animate-pulse rounded-xl bg-sand" />}>
          <GatedContact
            bookable
            userId={c.userId}
            name={c.companyName}
            nextPath={`/contractors/${c.id}`}
            whatsappText={`Hello ${contactName}, I found ${c.companyName} on Xera and would like a quote for a project.`}
          />
        </Suspense>
      }
    >
      <Panel title="Services">
        <div className="mt-3 flex flex-wrap gap-1.5">
          {c.trades.map((t) => <span key={t.name} className="badge-brand px-3 py-1 text-sm">{t.name}</span>)}
        </div>
        <p className="mt-5 text-xs font-semibold tracking-wide text-stone-500 uppercase">Takes jobs in</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {states.length ? states.map((s) => <span key={s.name} className="chip">{s.name}</span>) : <span className="text-sm text-stone-500">Not specified</span>}
        </div>
      </Panel>
      {c.bio && (
        <Panel title="About">
          <p className="mt-3 leading-relaxed whitespace-pre-line text-stone-700">{c.bio}</p>
        </Panel>
      )}
      <Panel title="Past projects">
        <PortfolioGrid items={c.portfolio} emptyText="No project photos yet." imageUrl={publicUrl} />
      </Panel>
      <Panel title="Reviews" id="reviews" className="scroll-mt-24">
        <ReviewsSection data={reviews} subjectName={c.companyName} emptyText="No reviews yet. Reviews come from customers who booked through Xera." />
      </Panel>
    </ProfileShell>
  );
}
