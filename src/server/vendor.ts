import "server-only";
import { notFound } from "next/navigation";
import { requireRole } from "./auth/dal";
import { prisma } from "./db/prisma";

/** Current vendor's profile and stores; redirects anyone who isn't a vendor. */
export async function requireVendor() {
  const user = await requireRole("VENDOR");
  const vendor = await prisma().vendorProfile.findUnique({
    where: { userId: user.id },
    select: {
      id: true,
      businessName: true,
      stores: { where: { isActive: true }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, address: true } },
    },
  });
  if (!vendor) notFound();
  return { user, vendor };
}

/** A product owned by this vendor, or 404. */
export async function getOwnProduct(vendorProfileId: string, productId: string) {
  const product = await prisma().product.findFirst({
    where: { id: productId, vendorProfileId },
    include: { stores: { select: { storeId: true, inStock: true, priceKobo: true } } },
  });
  if (!product) notFound();
  return product;
}
