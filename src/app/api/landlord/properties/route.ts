import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireLandlordApi } from "@/lib/auth-helpers";
import { propertySchema } from "@/lib/validations";

export async function GET() {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const properties = await db.property.findMany({
    where: { landlordId: auth.landlordProfileId },
    include: {
      _count: { select: { units: true } },
      units: {
        include: {
          tenancies: { where: { status: "ACTIVE" }, select: { id: true }, take: 1 },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(properties);
}

export async function POST(req: NextRequest) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = propertySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const property = await db.property.create({
    data: { ...parsed.data, landlordId: auth.landlordProfileId },
  });

  return NextResponse.json(property, { status: 201 });
}
