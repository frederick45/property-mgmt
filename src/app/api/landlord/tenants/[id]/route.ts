import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireLandlordApi } from "@/lib/auth-helpers";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const tenant = await db.tenantProfile.findUnique({
    where: { id: params.id },
    include: {
      user: { select: { email: true, createdAt: true } },
      tenancies: {
        include: {
          unit: { include: { property: true } },
        },
        orderBy: { startDate: "desc" },
      },
    },
  });

  if (!tenant) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }

  return NextResponse.json(tenant);
}
