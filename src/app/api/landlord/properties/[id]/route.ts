import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireLandlordApi, assertLandlordOwnsProperty } from "@/lib/auth-helpers";
import { propertySchema } from "@/lib/validations";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const property = await assertLandlordOwnsProperty(auth.landlordProfileId, params.id);
  if (!property) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const full = await db.property.findUnique({
    where: { id: params.id },
    include: {
      units: {
        include: {
          tenancies: {
            where: { status: "ACTIVE" },
            include: { tenant: { include: { user: { select: { email: true } } } } },
            take: 1,
          },
        },
        orderBy: { unitNumber: "asc" },
      },
    },
  });

  return NextResponse.json(full);
}

export async function PATCH(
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
  const parsed = propertySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const updated = await db.property.update({
    where: { id: params.id },
    data: parsed.data,
  });

  return NextResponse.json(updated);
}
