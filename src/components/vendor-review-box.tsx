import "server-only";
import { getCurrentUser } from "@/server/auth/dal";
import { vendorReviewState } from "@/server/reviews";
import { ReviewForm } from "./review-forms";

/** Review form for a vendor, shown only to people the vendor has replied to. Render in <Suspense>. */
export async function VendorReviewBox({ vendorUserId, name, back }: { vendorUserId: string; name: string; back: string }) {
  const viewer = await getCurrentUser();
  if (!viewer?.role) return null;
  const state = await vendorReviewState(viewer.id, vendorUserId);
  if (state.existing) return <p className="mt-4 text-sm text-stone-500">Thanks, you&apos;ve reviewed {name}.</p>;
  if (!state.canReview) return state.reason ? <p className="mt-4 text-xs text-stone-500">{state.reason}</p> : null;
  return (
    <div className="mt-5 border-t border-line pt-5">
      <ReviewForm vendorUserId={vendorUserId} back={back} name={name} />
    </div>
  );
}
