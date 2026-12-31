import "server-only";
import { getCurrentUser } from "@/server/auth/dal";
import { inbox } from "@/server/messages";
import { listNotifications } from "@/server/notifications";
import { featuredArtisans, featuredContractors, featuredVendors } from "@/server/search/featured";
import { publicUrl } from "@/server/storage/r2";
import { GuestRail, MemberRail, RailFrame, type Promo } from "./right-rail-view";

const url = (k: string | null | undefined) => (k ? publicUrl(k) : null);

/**
 * Desktop right column (xl and up, never on the home page). Members get recent
 * messages and notifications; visitors get featured pros for the page they're on.
 * Reads the session: render inside <Suspense fallback={null}>.
 */
export async function RightRail() {
  const user = await getCurrentUser();
  if (user?.role) {
    const [convos, notes] = await Promise.all([inbox(user.id), listNotifications(user.id, 10)]);
    return (
      <RailFrame>
        <MemberRail
          me={user.id}
          conversations={convos.slice(0, 12).map((c) => ({
            id: c.id, name: c.otherName ?? "Member", avatar: url(c.otherAvatar), unread: c.unread,
            last: c.lastBody ?? "", mine: c.lastSenderId === user.id, at: c.lastMessageAt.toISOString(),
          }))}
          notifications={notes.map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, read: !!n.readAt, at: n.createdAt.toISOString() }))}
        />
      </RailFrame>
    );
  }

  const [artisans, contractors, vendors] = await Promise.all([featuredArtisans(5), featuredContractors(5), featuredVendors(5)]);
  const promos: Record<"artisans" | "contractors" | "vendors", Promo[]> = {
    artisans: artisans.map((a) => ({
      href: `/artisans/${a.id}`, name: a.fullName, image: url(a.avatarKey), sub: a.trade, area: a.area,
      verified: a.verified, ratingAvg: a.ratingAvg, ratingCount: a.ratingCount,
    })),
    contractors: contractors.map((c) => ({
      href: `/contractors/${c.id}`, name: c.companyName, image: url(c.logoKey), sub: c.services.slice(0, 2).join(", ") || "Contractor",
      area: c.states.slice(0, 2).join(", ") || null, verified: c.verified, ratingAvg: c.ratingAvg, ratingCount: c.ratingCount,
    })),
    vendors: vendors.map((v) => ({
      href: `/vendors/${v.id}`, name: v.businessName, image: url(v.logoKey), sub: v.categories.join(", ") || `${v.productCount} products`,
      area: v.area, verified: v.verified, ratingAvg: v.ratingAvg, ratingCount: v.ratingCount,
    })),
  };
  return (
    <RailFrame>
      <GuestRail promos={promos} />
    </RailFrame>
  );
}
