import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Factory, MapPin, Package, Store, Truck } from "lucide-react";
import { GatedContact } from "@/components/gated-contact";
import { ListingGrid, ProductTile } from "@/components/listing-cards";
import { ReviewsSection } from "@/components/reviews";
import { VendorReviewBox } from "@/components/vendor-review-box";
import { RatingLine } from "@/components/stars";
import { ProfileShell } from "@/components/profile";
import { ProfileSkeleton } from "@/components/profile-skeleton";
import { Avatar, Fact, Panel, VerifiedBadge } from "@/components/ui";
import { prisma } from "@/server/db/prisma";
import { reviewsFor } from "@/server/reviews";
import { publicUrl } from "@/server/storage/r2";

const TYPE = { RETAILER: "Retailer", WHOLESALER: "Wholesaler", MANUFACTURER: "Manufacturer" } as const;

export default function VendorPage(props: PageProps<"/vendors/[id]">) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <Vendor {...props} />
    </Suspense>
  );
}

/** A vendor's storefront: what they sell and where to find them. */
async function Vendor({ params }: PageProps<"/vendors/[id]">) {
  const { id } = await params;
  const v = await prisma().vendorProfile.findFirst({
    where: { id, user: { status: "ACTIVE", role: "VENDOR" } },
    select: {
      id: true, userId: true, businessName: true, businessType: true, bio: true, logoKey: true, verificationStatus: true,
      stores: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, address: true, offersDelivery: true, lga: { select: { name: true } }, state: { select: { name: true } } },
      },
      products: {
        where: { isActive: true, stores: { some: { inStock: true, store: { isActive: true } } } },
        orderBy: { createdAt: "desc" },
        take: 48,
        select: {
          id: true, name: true, unit: true, priceKobo: true, imageKeys: true,
          stores: {
            where: { inStock: true, store: { isActive: true } },
            select: { priceKobo: true, store: { select: { offersDelivery: true, lga: { select: { name: true } } } } },
          },
        },
      },
    },
  });
  if (!v || v.stores.length === 0) notFound();

  const reviews = await reviewsFor(v.userId);
  const verified = v.verificationStatus === "VERIFIED";
  const delivers = v.stores.some((s) => s.offersDelivery);
  const first = v.stores[0];

  return (
    <ProfileShell
      back={{ href: "/search", label: "Back to materials" }}
      avatar={<Avatar name={v.businessName} src={v.logoKey ? publicUrl(v.logoKey) : null} size="xl" square />}
      square
      title={v.businessName}
      badges={verified && <VerifiedBadge />}
      subtitle={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600">
          <RatingLine avg={reviews.avg} count={reviews.count} />
          <Fact icon={MapPin}>{first.lga.name}, {first.state.name}{v.stores.length > 1 ? ` + ${v.stores.length - 1} more` : ""}</Fact>
          <Fact icon={Factory}>{TYPE[v.businessType]}</Fact>
        </div>
      }
      stats={[
        { icon: Package, label: "In stock", value: v.products.length },
        { icon: Store, label: "Stores", value: v.stores.length },
        { icon: Truck, label: "Delivery", value: delivers ? "Yes" : "Pickup only" },
        { icon: Factory, label: "Type", value: TYPE[v.businessType] },
      ]}
      contact={
        <Suspense fallback={<div className="h-24 animate-pulse rounded-xl bg-sand" />}>
          <GatedContact
            userId={v.userId}
            name={v.businessName}
            nextPath={`/vendors/${v.id}`}
            whatsappText={`Hello ${v.businessName}, I found your store on Xera and would like to ask about your materials.`}
          />
        </Suspense>
      }
    >
      <section>
        <h2 className="font-display mb-3 text-lg font-bold">Products</h2>
        {v.products.length ? (
          <ListingGrid>
            {v.products.map((p) => {
              const cheapest = p.stores.reduce((a, b) => ((b.priceKobo ?? p.priceKobo) < (a.priceKobo ?? p.priceKobo) ? b : a));
              return (
                <ProductTile
                  key={p.id}
                  href={`/products/${p.id}`}
                  p={{
                    productId: p.id,
                    name: p.name,
                    imageKey: p.imageKeys[0] ?? null,
                    unit: p.unit,
                    priceKobo: cheapest.priceKobo ?? p.priceKobo,
                    vendorName: v.businessName,
                    vendorVerified: verified,
                    offersDelivery: p.stores.some((s) => s.store.offersDelivery),
                    place: cheapest.store.lga.name,
                    moreStores: p.stores.length - 1,
                  }}
                />
              );
            })}
          </ListingGrid>
        ) : (
          <p className="text-sm text-stone-500">Nothing in stock right now.</p>
        )}
      </section>

      <Panel title="Stores">
        <ul className="mt-3 divide-y divide-line">
          {v.stores.map((s) => (
            <li key={s.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{s.name}</p>
                <p className="text-sm text-stone-500">{s.address}, {s.lga.name}, {s.state.name}</p>
              </div>
              {s.offersDelivery && <span className="badge-brand shrink-0 px-2 py-0.5 text-xs">Delivers</span>}
            </li>
          ))}
        </ul>
      </Panel>

      {v.bio && (
        <Panel title="About">
          <p className="mt-3 leading-relaxed whitespace-pre-line text-stone-700">{v.bio}</p>
        </Panel>
      )}
      <Panel title="Reviews" id="reviews" className="scroll-mt-24">
        <ReviewsSection data={reviews} subjectName={v.businessName} emptyText="No reviews yet. Customers who have messaged this vendor can review them." />
        <Suspense fallback={null}>
          <VendorReviewBox vendorUserId={v.userId} name={v.businessName} back={`/vendors/${v.id}`} />
        </Suspense>
      </Panel>
    </ProfileShell>
  );
}
