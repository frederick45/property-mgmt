import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireLandlordApi, assertLandlordOwnsUnit } from "@/lib/auth-helpers";
import { tenancyCreateSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = tenancyCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const { unitId, tenantProfileId, startDate, rentAmount, rentFrequency } = parsed.data;

  // Authorization: unit must belong to this landlord
  const unit = await assertLandlordOwnsUnit(auth.landlordProfileId, unitId);
  if (!unit) {
    return NextResponse.json({ error: "Unit not found" }, { status: 404 });
  }

  // Business rule: one active tenancy per unit
  const existingUnitTenancy = await db.tenancy.findFirst({
    where: { unitId, status: "ACTIVE" },
  });
  if (existingUnitTenancy) {
    return NextResponse.json(
      { error: "This unit already has an active tenancy" },
      { status: 409 }
    );
  }

  // Business rule: one active tenancy per tenant
  const existingTenantTenancy = await db.tenancy.findFirst({
    where: { tenantId: tenantProfileId, status: "ACTIVE" },
  });
  if (existingTenantTenancy) {
    return NextResponse.json(
      { error: "This tenant already has an active tenancy" },
      { status: 409 }
    );
  }

  // Verify tenant profile exists
  const tenantProfile = await db.tenantProfile.findUnique({
    where: { id: tenantProfileId },
  });
  if (!tenantProfile) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }

  const tenancy = await db.tenancy.create({
    data: {
      unitId,
      tenantId: tenantProfileId,
      startDate: new Date(startDate),
      rentAmount,
      rentFrequency,
      status: "ACTIVE",
    },
  });

  return NextResponse.json(tenancy, { status: 201 });
}
