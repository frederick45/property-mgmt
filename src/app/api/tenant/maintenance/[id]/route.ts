import { NextResponse } from "next/server";
import { requireTenantApi } from "@/lib/auth-helpers";
import { db } from "@/lib/db";

// GET /api/tenant/maintenance/[id] — full detail (no internal notes)
export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireTenantApi();
  if (!auth.ok) return auth.response;
  const { tenantProfileId } = auth;

  const maintenance = await db.maintenanceRequest.findFirst({
    where: { id: params.id, tenantId: tenantProfileId },
    include: {
      unit: {
        include: {
          property: {
            include: {
              landlord: {
                select: {
                  firstName: true,
                  lastName: true,
                  phone: true,
                  user: { select: { email: true } },
                },
              },
            },
          },
        },
      },
      attachments: { orderBy: { createdAt: "asc" } },
      comments: {
        include: { author: { select: { id: true } } },
        orderBy: { createdAt: "asc" },
      },
      statusHistory: {
        include: { changedBy: { select: { id: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
      // internalNotes intentionally excluded from tenant-facing route
    },
  });

  if (!maintenance) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(maintenance);
}
