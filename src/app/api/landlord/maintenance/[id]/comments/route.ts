import { NextRequest, NextResponse } from "next/server";
import { requireLandlordApi } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { maintenanceCommentSchema } from "@/lib/validations";

// POST /api/landlord/maintenance/[id]/comments — landlord adds a visible comment
export async function POST(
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
    include: { author: { select: { id: true, role: true } } },
  });

  // Notify the tenant
  const tenantUserId = maintenance.tenant.user?.id;
  if (tenantUserId) {
    await db.notification.create({
      data: {
        userId: tenantUserId,
        type: "MAINTENANCE_COMMENT",
        title: "Landlord added a comment",
        body: maintenance.title,
        link: `/tenant/maintenance/${params.id}`,
      },
    });
  }

  return NextResponse.json(comment, { status: 201 });
}
