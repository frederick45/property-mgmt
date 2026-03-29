import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireLandlordApi, assertLandlordOwnsTenancy } from "@/lib/auth-helpers";
import { paymentSchema } from "@/lib/validations";
import { recomputeChargeStatus } from "@/lib/rent-service";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string; chargeId: string } }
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

  const charge = await db.rentCharge.findFirst({
    where: { id: params.chargeId, tenancyId: params.id },
  });
  if (!charge) {
    return NextResponse.json({ error: "Charge not found" }, { status: 404 });
  }

  const payments = await db.paymentRecord.findMany({
    where: { chargeId: params.chargeId },
    orderBy: { paidDate: "asc" },
  });
  return NextResponse.json(payments);
}

/**
 * POST /api/landlord/tenancies/:id/charges/:chargeId/payments
 * Records a manual payment against a specific charge.
 *
 * Duplicate-entry protection: amount cannot exceed the remaining balance.
 * A fully paid charge (balance = 0) cannot receive further payments.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; chargeId: string } }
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

  // Verify charge belongs to this tenancy
  const charge = await db.rentCharge.findFirst({
    where: { id: params.chargeId, tenancyId: params.id },
    include: { payments: { select: { amount: true } } },
  });
  if (!charge) {
    return NextResponse.json({ error: "Charge not found" }, { status: 404 });
  }

  // Validate body
  const body = await req.json();
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const chargeAmount = Number(charge.amount);
  const alreadyPaid = charge.payments.reduce(
    (sum, p) => sum + Number(p.amount),
    0
  );
  const remaining = chargeAmount - alreadyPaid;

  // Duplicate-entry / overpayment protection
  if (remaining <= 0) {
    return NextResponse.json(
      { error: "This charge is already fully paid" },
      { status: 409 }
    );
  }
  if (parsed.data.amount > remaining + 0.001) {
    // +0.001 for floating point tolerance
    return NextResponse.json(
      {
        error: `Payment amount ($${parsed.data.amount.toFixed(2)}) exceeds the remaining balance ($${remaining.toFixed(2)})`,
      },
      { status: 422 }
    );
  }

  const payment = await db.paymentRecord.create({
    data: {
      tenancyId: params.id,
      chargeId: params.chargeId,
      amount: parsed.data.amount,
      paidDate: new Date(parsed.data.paidDate),
      method: parsed.data.method ?? null,
      notes: parsed.data.notes ?? null,
    },
  });

  // Recompute charge status after payment
  await recomputeChargeStatus(params.chargeId);

  return NextResponse.json(payment, { status: 201 });
}
