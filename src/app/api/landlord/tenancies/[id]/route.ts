import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireLandlordApi, assertLandlordOwnsTenancy } from "@/lib/auth-helpers";
import { tenancyEndSchema } from "@/lib/validations";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const tenancy = await assertLandlordOwnsTenancy(auth.landlordProfileId, params.id);
  if (!tenancy) {
    return NextResponse.json({ error: "Tenancy not found" }, { status: 404 });
  }

  return NextResponse.json(tenancy);
}

/**
 * PATCH is used to end a tenancy.
 * Body: { action: "end", endDate: "YYYY-MM-DD" }
 * Historical record is preserved — status changes to ENDED, endDate is set.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const tenancy = await assertLandlordOwnsTenancy(auth.landlordProfileId, params.id);
  if (!tenancy) {
    return NextResponse.json({ error: "Tenancy not found" }, { status: 404 });
  }

  if (tenancy.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Only active tenancies can be ended" },
      { status: 409 }
    );
  }

  const body = await req.json();
  const parsed = tenancyEndSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const updated = await db.tenancy.update({
    where: { id: params.id },
    data: {
      status: "ENDED",
      endDate: new Date(parsed.data.endDate),
    },
  });

  return NextResponse.json(updated);
}
