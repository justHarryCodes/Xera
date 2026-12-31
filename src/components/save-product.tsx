import "server-only";
import { Bell, BellRing } from "lucide-react";
import { toggleSaved } from "@/app/saved/actions";
import { getCurrentUser } from "@/server/auth/dal";
import { isSaved, watchProduct } from "@/server/price-alerts";

/**
 * "Watch price" button. Also records the view, so people who only looked
 * still hear about price drops and cheaper options nearby. Render in <Suspense>.
 */
export async function SaveProduct({ productId }: { productId: string }) {
  const user = await getCurrentUser();
  if (!user?.role) return null;
  await watchProduct(user.id, productId, "VIEWED");
  const saved = await isSaved(user.id, productId);
  return (
    <form action={toggleSaved} className="mt-3">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="save" value={saved ? "0" : "1"} />
      <button className={saved ? "btn-dark btn-sm" : "btn-outline btn-sm"}>
        {saved ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
        {saved ? "Watching price" : "Watch price"}
      </button>
      <p className="mt-1.5 text-xs text-stone-500">
        {saved ? "We'll tell you if it gets cheaper here or nearby." : "Get told when it gets cheaper, here or at a store near you."}
      </p>
    </form>
  );
}
