import { NextRequest, NextResponse } from "next/server";
import { requireTenantApi } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { maintenanceCreateSchema } from "@/lib/validations";

// GET /api/tenant/maintenance — list own requests (newest first)
export async function GET() {
  const auth = await requireTenantApi();
  if (!auth.ok) return auth.response;
  const { tenantProfileId } = auth;

  const requests = await db.maintenanceRequest.findMany({
    where: { tenantId: tenantProfileId },
    include: {
      unit: { include: { property: { select: { name: true } } } },
      attachments: { select: { id: true, url: true, filename: true }, orderBy: { createdAt: "asc" } },
      _count: { select: { comments: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(requests);
}

// POST /api/tenant/maintenance — create a new request
export async function POST(request: NextRequest) {
  const auth = await requireTenantApi();
  if (!auth.ok) return auth.response;
  const { tenantProfileId, userId } = auth;

  // Tenant must have an active tenancy to submit requests
  const activeTenancy = await db.tenancy.findFirst({
    where: { tenantId: tenantProfileId, status: "ACTIVE" },
    include: { unit: { include: { property: { select: { name: true, landlord: { include: { user: { select: { id: true } } } } } } } } },
  });

  if (!activeTenancy) {
    return NextResponse.json(
      { error: "No active tenancy — cannot submit maintenance requests" },
      { status: 403 }
    );
  }

  const body = await request.json();
  const parsed = maintenanceCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const { title, description, category, priority } = parsed.data;

  const maintenance = await db.maintenanceRequest.create({
    data: {
      unitId: activeTenancy.unitId,
      tenantId: tenantProfileId,
      title,
      description,
      category,
      priority,
      // Record creation event in status history
      statusHistory: {
        create: {
          toStatus: "OPEN",
          changedById: userId,
        },
      },
    },
    include: {
      unit: { include: { property: { select: { name: true } } } },
    },
  });

  // Notify the landlord
  const landlordUserId = activeTenancy.unit.property.landlord?.user?.id;
  if (landlordUserId) {
    await db.notification.create({
      data: {
        userId: landlordUserId,
        type: "MAINTENANCE_NEW",
        title: "New maintenance request",
        body: `${title} — ${activeTenancy.unit.property.name ?? ""}`,
        link: `/landlord/maintenance/${maintenance.id}`,
      },
    });
  }

  return NextResponse.json(maintenance, { status: 201 });
}
