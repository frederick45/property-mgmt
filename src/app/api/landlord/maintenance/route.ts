import { NextRequest, NextResponse } from "next/server";
import { requireLandlordApi } from "@/lib/auth-helpers";
import { db } from "@/lib/db";

// GET /api/landlord/maintenance?status=&propertyId=&unitId=
// Lists all maintenance requests across the landlord's portfolio
export async function GET(request: NextRequest) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;
  const { landlordProfileId } = auth;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") ?? undefined;
  const propertyId = searchParams.get("propertyId") ?? undefined;
  const unitId = searchParams.get("unitId") ?? undefined;

  const requests = await db.maintenanceRequest.findMany({
    where: {
      unit: {
        property: { landlordId: landlordProfileId },
        ...(propertyId ? { propertyId } : {}),
        ...(unitId ? { id: unitId } : {}),
      },
      ...(status ? { status: status as never } : {}),
    },
    include: {
      unit: {
        include: {
          property: { select: { id: true, name: true } },
        },
      },
      tenant: {
        select: { firstName: true, lastName: true },
      },
      attachments: { select: { id: true, url: true } },
      _count: { select: { comments: true, internalNotes: true } },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json(requests);
}
