/**
 * GET /api/tenant/tenancy-context
 * Returns the landlord's userId for the tenant's active tenancy.
 * Used by the tenant messages page to start a new thread.
 */

import { NextResponse } from "next/server";
import { requireTenantApi } from "@/lib/auth-helpers";
import { db } from "@/lib/db";

export async function GET() {
  const auth = await requireTenantApi();
  if (!auth.ok) return auth.response;

  const activeTenancy = await db.tenancy.findFirst({
    where: { tenantId: auth.tenantProfileId, status: "ACTIVE" },
    include: {
      unit: {
        include: {
          property: {
            include: {
              landlord: { include: { user: { select: { id: true } } } },
            },
          },
        },
      },
    },
  });

  if (!activeTenancy) {
    return NextResponse.json({ landlordUserId: null });
  }

  return NextResponse.json({
    landlordUserId: activeTenancy.unit.property.landlord.user.id,
    tenancyId: activeTenancy.id,
  });
}
