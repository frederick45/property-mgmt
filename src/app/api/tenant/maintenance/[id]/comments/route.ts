import { NextRequest, NextResponse } from "next/server";
import { requireTenantApi } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { maintenanceCommentSchema } from "@/lib/validations";

// POST /api/tenant/maintenance/[id]/comments — add a follow-up comment
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireTenantApi();
  if (!auth.ok) return auth.response;
  const { tenantProfileId, userId } = auth;

  // Ensure the request belongs to this tenant
  const maintenance = await db.maintenanceRequest.findFirst({
    where: { id: params.id, tenantId: tenantProfileId },
    include: {
      unit: {
        include: {
          property: {
            select: { landlord: { include: { user: { select: { id: true } } } } },
          },
        },
      },
    },
  });

  if (!maintenance) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (maintenance.status === "CLOSED") {
    return NextResponse.json(
      { error: "Cannot comment on a closed request" },
      { status: 403 }
    );
  }

  const body = await request.json();
  const parsed = maintenanceCommentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const comment = await db.maintenanceComment.create({
    data: {
      requestId: params.id,
      authorId: userId,
      body: parsed.data.body,
    },
    include: { author: { select: { id: true } } },
  });

  // Notify the landlord
  const landlordUserId = maintenance.unit.property.landlord?.user?.id;
  if (landlordUserId) {
    await db.notification.create({
      data: {
        userId: landlordUserId,
        type: "MAINTENANCE_COMMENT",
        title: "Tenant added a comment",
        body: maintenance.title,
        link: `/landlord/maintenance/${params.id}`,
      },
    });
  }

  return NextResponse.json(comment, { status: 201 });
}
