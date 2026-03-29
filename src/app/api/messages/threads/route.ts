/**
 * GET  /api/messages/threads  — list threads for current user (inbox)
 * POST /api/messages/threads  — create a new thread
 *
 * Authorization:
 *   - LANDLORD: can create a thread with any of their tenants.
 *   - TENANT:   can only create a thread with their active tenancy's landlord.
 *   - Both roles can only list their own threads.
 */

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { messageThreadCreateSchema } from "@/lib/validations";

// Shared include for thread list items
const THREAD_LIST_INCLUDE = {
  landlord: { select: { id: true, landlordProfile: { select: { firstName: true, lastName: true } } } },
  tenant: { select: { id: true, tenantProfile: { select: { firstName: true, lastName: true } } } },
  tenancy: { select: { id: true, unit: { select: { unitNumber: true, property: { select: { name: true } } } } } },
  maintenanceRequest: { select: { id: true, title: true } },
  messages: {
    orderBy: { createdAt: "desc" as const },
    take: 1,
    select: { id: true, body: true, senderId: true, readAt: true, createdAt: true },
  },
  _count: { select: { messages: true } },
} as const;

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const userId = session.user.id;

    const threads = await db.messageThread.findMany({
      where: {
        OR: [{ landlordId: userId }, { tenantId: userId }],
      },
      include: THREAD_LIST_INCLUDE,
      orderBy: { updatedAt: "desc" },
    });

    const annotated = threads.map((t) => {
      const unread = t.messages.filter(
        (m) => m.senderId !== userId && m.readAt === null
      ).length;
      return { ...t, lastMessage: t.messages[0] ?? null, unreadIndicator: unread > 0 };
    });

    return NextResponse.json(annotated);
  } catch (err) {
    console.error("[GET /api/messages/threads]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const parsed = messageThreadCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
        { status: 422 }
      );
    }

    const { otherUserId, subject, tenancyId, maintenanceRequestId } = parsed.data;
    const userId = session.user.id;
    const role = session.user.role;

    let landlordId: string;
    let tenantId: string;

    if (role === "LANDLORD") {
      landlordId = userId;
      tenantId = otherUserId;

      const landlordProfile = await db.landlordProfile.findUnique({
        where: { userId: landlordId },
        select: { id: true },
      });
      if (!landlordProfile) {
        return NextResponse.json({ error: "Profile not found" }, { status: 404 });
      }

      const tenantInPortfolio = await db.tenancy.findFirst({
        where: {
          unit: { property: { landlordId: landlordProfile.id } },
          tenant: { userId: tenantId },
        },
      });
      if (!tenantInPortfolio) {
        return NextResponse.json(
          { error: "Tenant is not in your portfolio" },
          { status: 403 }
        );
      }
    } else {
      // TENANT — can only message their active tenancy's landlord
      tenantId = userId;
      landlordId = otherUserId;

      const tenantProfile = await db.tenantProfile.findUnique({
        where: { userId: tenantId },
        select: { id: true },
      });
      if (!tenantProfile) {
        return NextResponse.json({ error: "Profile not found" }, { status: 404 });
      }

      const activeTenancy = await db.tenancy.findFirst({
        where: {
          tenantId: tenantProfile.id,
          status: "ACTIVE",
          unit: { property: { landlord: { userId: landlordId } } },
        },
      });
      if (!activeTenancy) {
        return NextResponse.json(
          { error: "You can only message your active tenancy landlord" },
          { status: 403 }
        );
      }
    }

    const thread = await db.messageThread.create({
      data: {
        landlordId,
        tenantId,
        subject: subject?.trim() || null,
        tenancyId: tenancyId || null,
        maintenanceRequestId: maintenanceRequestId || null,
      },
      include: THREAD_LIST_INCLUDE,
    });

    return NextResponse.json(thread, { status: 201 });
  } catch (err) {
    console.error("[POST /api/messages/threads]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
