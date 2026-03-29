import { NextRequest, NextResponse } from "next/server";
import { requireLandlordApi } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { maintenanceStatusSchema } from "@/lib/validations";

// GET /api/landlord/maintenance/[id] — full detail including internal notes
export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;
  const { landlordProfileId } = auth;

  const maintenance = await db.maintenanceRequest.findFirst({
    where: {
      id: params.id,
      unit: { property: { landlordId: landlordProfileId } },
    },
    include: {
      unit: {
        include: { property: { select: { id: true, name: true, address: true } } },
      },
      tenant: {
        select: {
          firstName: true,
          lastName: true,
          phone: true,
          user: { select: { email: true } },
        },
      },
      attachments: { orderBy: { createdAt: "asc" } },
      comments: {
        include: { author: { select: { id: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
      internalNotes: {
        include: { author: { select: { id: true } } },
        orderBy: { createdAt: "asc" },
      },
      statusHistory: {
        include: { changedBy: { select: { id: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!maintenance) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(maintenance);
}

// PATCH /api/landlord/maintenance/[id] — update status
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;
  const { landlordProfileId, userId } = auth;

  const maintenance = await db.maintenanceRequest.findFirst({
    where: {
      id: params.id,
      unit: { property: { landlordId: landlordProfileId } },
    },
    include: {
      tenant: { include: { user: { select: { id: true } } } },
    },
  });

  if (!maintenance) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = maintenanceStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const { status, note } = parsed.data;

  if (status === maintenance.status) {
    return NextResponse.json({ error: "Status is already set to that value" }, { status: 422 });
  }

  const [updated] = await db.$transaction([
    db.maintenanceRequest.update({
      where: { id: params.id },
      data: { status },
    }),
    db.maintenanceStatusHistory.create({
      data: {
        requestId: params.id,
        fromStatus: maintenance.status,
        toStatus: status,
        changedById: userId,
        note: note ?? null,
      },
    }),
  ]);

  // Notify the tenant
  const tenantUserId = maintenance.tenant.user?.id;
  if (tenantUserId) {
    const statusLabel: Record<string, string> = {
      IN_PROGRESS: "In progress",
      RESOLVED: "Resolved",
      CLOSED: "Closed",
      OPEN: "Re-opened",
    };
    await db.notification.create({
      data: {
        userId: tenantUserId,
        type: "MAINTENANCE_STATUS",
        title: `Maintenance request ${statusLabel[status] ?? status.toLowerCase()}`,
        body: maintenance.title,
        link: `/tenant/maintenance/${params.id}`,
      },
    });
  }

  return NextResponse.json(updated);
}
