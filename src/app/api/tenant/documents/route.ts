/**
 * GET /api/tenant/documents
 *
 * Returns only SHARED documents that are explicitly linked to the tenant's
 * active tenancy — by propertyId, unitId, tenancyId, or maintenanceRequestId
 * on their unit.
 *
 * LANDLORD_ONLY documents are NEVER included, regardless of what query params
 * the client sends.
 */

import { NextResponse } from "next/server";
import { requireTenantApi } from "@/lib/auth-helpers";
import { db } from "@/lib/db";

export async function GET() {
  const auth = await requireTenantApi();
  if (!auth.ok) return auth.response;
  const { tenantProfileId } = auth;

  const activeTenancy = await db.tenancy.findFirst({
    where: { tenantId: tenantProfileId, status: "ACTIVE" },
    include: { unit: { include: { property: { select: { id: true } } } } },
  });

  if (!activeTenancy) {
    return NextResponse.json([]);
  }

  const tenantPropertyId = activeTenancy.unit.propertyId;
  const tenantUnitId = activeTenancy.unitId;
  const tenantTenancyId = activeTenancy.id;

  // Fetch all maintenance request IDs on the tenant's unit to include
  // documents linked to those requests
  const maintenanceRequestIds = await db.maintenanceRequest.findMany({
    where: { unitId: tenantUnitId },
    select: { id: true },
  }).then((rows) => rows.map((r) => r.id));

  const docs = await db.document.findMany({
    where: {
      visibility: "SHARED", // hard-coded — never return LANDLORD_ONLY
      OR: [
        { propertyId: tenantPropertyId },
        { unitId: tenantUnitId },
        { tenancyId: tenantTenancyId },
        ...(maintenanceRequestIds.length > 0
          ? [{ maintenanceRequestId: { in: maintenanceRequestIds } }]
          : []),
      ],
    },
    select: {
      id: true,
      name: true,
      description: true,
      type: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
      // Link labels for context
      property: { select: { name: true } },
      unit: { select: { unitNumber: true } },
      tenancy: { select: { id: true } },
      maintenanceRequest: { select: { id: true, title: true } },
      // storagePath and uploadedBy are never sent to tenant
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(docs);
}
