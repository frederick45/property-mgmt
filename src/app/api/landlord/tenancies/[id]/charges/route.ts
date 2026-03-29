import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireLandlordApi, assertLandlordOwnsTenancy } from "@/lib/auth-helpers";
import { syncRentCharges } from "@/lib/rent-service";

/**
 * GET /api/landlord/tenancies/:id/charges
 * Syncs charges (idempotent) then returns all, newest first.
 */
export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const tenancy = await assertLandlordOwnsTenancy(
    auth.landlordProfileId,
    params.id
  );
  if (!tenancy) {
    return NextResponse.json({ error: "Tenancy not found" }, { status: 404 });
  }

  // Lazy sync: generate any missing charges and recompute statuses
  await syncRentCharges(params.id);

  const charges = await db.rentCharge.findMany({
    where: { tenancyId: params.id },
    include: {
      payments: {
        orderBy: { paidDate: "asc" },
      },
    },
    orderBy: { dueDate: "desc" },
  });

  return NextResponse.json(charges);
}
