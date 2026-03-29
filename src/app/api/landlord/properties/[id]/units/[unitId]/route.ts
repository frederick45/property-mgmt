import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireLandlordApi, assertLandlordOwnsUnit } from "@/lib/auth-helpers";
import { unitSchema } from "@/lib/validations";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string; unitId: string } }
) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const unit = await assertLandlordOwnsUnit(auth.landlordProfileId, params.unitId);
  if (!unit || unit.propertyId !== params.id) {
    return NextResponse.json({ error: "Unit not found" }, { status: 404 });
  }

  const full = await db.unit.findUnique({
    where: { id: params.unitId },
    include: {
      property: true,
      tenancies: {
        include: { tenant: { include: { user: { select: { email: true } } } } },
        orderBy: { startDate: "desc" },
      },
    },
  });

  return NextResponse.json(full);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string; unitId: string } }
) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const unit = await assertLandlordOwnsUnit(auth.landlordProfileId, params.unitId);
  if (!unit || unit.propertyId !== params.id) {
    return NextResponse.json({ error: "Unit not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = unitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  // Changing unit number? Check uniqueness within property.
  if (parsed.data.unitNumber !== unit.unitNumber) {
    const conflict = await db.unit.findFirst({
      where: { propertyId: params.id, unitNumber: parsed.data.unitNumber },
    });
    if (conflict) {
      return NextResponse.json(
        { error: `Unit "${parsed.data.unitNumber}" already exists in this property` },
        { status: 409 }
      );
    }
  }

  const updated = await db.unit.update({
    where: { id: params.unitId },
    data: {
      unitNumber: parsed.data.unitNumber,
      bedrooms: parsed.data.bedrooms ?? null,
      bathrooms: parsed.data.bathrooms ?? null,
      weeklyRent: parsed.data.weeklyRent ?? null,
    },
  });

  return NextResponse.json(updated);
}
