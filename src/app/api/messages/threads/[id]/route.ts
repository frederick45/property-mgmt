/**
 * GET /api/messages/threads/[id]
 *
 * Returns the full thread with all messages.
 * Marks all messages from the OTHER participant as read.
 * Authorization: current user must be landlordId or tenantId on the thread.
 */

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;

  const thread = await db.messageThread.findFirst({
    where: {
      id: params.id,
      OR: [{ landlordId: userId }, { tenantId: userId }],
    },
    include: {
      landlord: {
        select: {
          id: true,
          landlordProfile: { select: { firstName: true, lastName: true } },
        },
      },
      tenant: {
        select: {
          id: true,
          tenantProfile: { select: { firstName: true, lastName: true } },
        },
      },
      tenancy: {
        select: {
          id: true,
          unit: { select: { unitNumber: true, property: { select: { name: true } } } },
        },
      },
      maintenanceRequest: { select: { id: true, title: true, status: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        select: { id: true, body: true, senderId: true, readAt: true, createdAt: true },
      },
    },
  });

  if (!thread) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Mark messages from the other participant as read
  await db.message.updateMany({
    where: {
      threadId: params.id,
      senderId: { not: userId },
      readAt: null,
    },
    data: { readAt: new Date() },
  });

  return NextResponse.json(thread);
}
