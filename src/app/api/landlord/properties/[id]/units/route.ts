import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireLandlordApi, assertLandlordOwnsProperty } from "@/lib/auth-helpers";
import { unitSchema } from "@/lib/validations";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const owned = await assertLandlordOwnsProperty(auth.landlordProfileId, params.id);
  if (!owned) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const units = await db.unit.findMany({
    where: { propertyId: params.id },
    include: {
      tenancies: {
        where: { status: "ACTIVE" },
        include: { tenant: { include: { user: { select: { email: true } } } } },
        take: 1,
      },
    },
    orderBy: { unitNumber: "asc" },
  });

  return NextResponse.json(units);
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const owned = await assertLandlordOwnsProperty(auth.landlordProfileId, params.id);
  if (!owned) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = unitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  // Unit number must be unique within the property
  const existing = await db.unit.findFirst({
    where: { propertyId: params.id, unitNumber: parsed.data.unitNumber },
  });
  if (existing) {
    return NextResponse.json(
      { error: `Unit "${parsed.data.unitNumber}" already exists in this property` },
      { status: 409 }
    );
  }

  const unit = await db.unit.create({
    data: {
      propertyId: params.id,
      unitNumber: parsed.data.unitNumber,
      bedrooms: parsed.data.bedrooms ?? null,
      bathrooms: parsed.data.bathrooms ?? null,
      weeklyRent: parsed.data.weeklyRent ?? null,
    },
  });

  return NextResponse.json(unit, { status: 201 });
}
