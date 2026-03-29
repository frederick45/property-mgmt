/**
 * PATCH /api/notifications/[id]/read
 * Marks a single notification as read. Only the owner may mark it.
 */

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

export async function PATCH(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const notification = await db.notification.findFirst({
    where: { id: params.id, userId: session.user.id },
  });

  if (!notification) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (notification.readAt) {
    return NextResponse.json(notification); // already read
  }

  const updated = await db.notification.update({
    where: { id: params.id },
    data: { readAt: new Date() },
  });

  return NextResponse.json(updated);
}
