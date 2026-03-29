import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireLandlordApi, assertLandlordOwnsTenancy } from "@/lib/auth-helpers";
import { recomputeChargeStatus } from "@/lib/rent-service";

/**
 * DELETE /api/landlord/tenancies/:id/charges/:chargeId/payments/:paymentId
 * Removes a payment that was recorded in error, then recomputes the charge status.
 */
export async function DELETE(
  _req: NextRequest,
  {
    params,
  }: { params: { id: string; chargeId: string; paymentId: string } }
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

  // Verify payment belongs to this charge/tenancy
  const payment = await db.paymentRecord.findFirst({
    where: {
      id: params.paymentId,
      chargeId: params.chargeId,
      tenancyId: params.id,
    },
  });
  if (!payment) {
    return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  }

  await db.paymentRecord.delete({ where: { id: params.paymentId } });
  await recomputeChargeStatus(params.chargeId);

  return new NextResponse(null, { status: 204 });
}
