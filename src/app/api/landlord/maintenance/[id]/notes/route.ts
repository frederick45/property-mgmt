import { NextRequest, NextResponse } from "next/server";
import { requireLandlordApi } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { maintenanceInternalNoteSchema } from "@/lib/validations";

// POST /api/landlord/maintenance/[id]/notes — add an internal note (landlord only)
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
    select: { id: true },
  });

  if (!maintenance) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = maintenanceInternalNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const note = await db.maintenanceInternalNote.create({
    data: {
      requestId: params.id,
      authorId: userId,
      body: parsed.data.body,
    },
    include: { author: { select: { id: true } } },
  });

  return NextResponse.json(note, { status: 201 });
}
