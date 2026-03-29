/**
 * POST /api/messages/threads/[id]/messages
 *
 * Sends a message in a thread.
 * Authorization: current user must be landlordId or tenantId on the thread.
 * Creates a notification for the recipient.
 */

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { messageReplySchema } from "@/lib/validations";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const userId = session.user.id;

    // Fetch thread and verify participation
    const thread = await db.messageThread.findFirst({
      where: {
        id: params.id,
        OR: [{ landlordId: userId }, { tenantId: userId }],
      },
      select: {
        id: true,
        landlordId: true,
        tenantId: true,
        subject: true,
        landlord: { select: { landlordProfile: { select: { firstName: true, lastName: true } } } },
        tenant: { select: { tenantProfile: { select: { firstName: true, lastName: true } } } },
      },
    });

    if (!thread) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const parsed = messageReplySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
        { status: 422 }
      );
    }

    // Create message and bump thread updatedAt atomically
    const [message] = await db.$transaction([
      db.message.create({
        data: {
          threadId: params.id,
          senderId: userId,
          body: parsed.data.body,
        },
      }),
      db.messageThread.update({
        where: { id: params.id },
        data: { updatedAt: new Date() },
      }),
    ]);

    // Notify the other participant
    const recipientId =
      userId === thread.landlordId ? thread.tenantId : thread.landlordId;
    const senderName =
      userId === thread.landlordId
        ? `${thread.landlord.landlordProfile?.firstName ?? ""} ${thread.landlord.landlordProfile?.lastName ?? ""}`.trim() || "Landlord"
        : `${thread.tenant.tenantProfile?.firstName ?? ""} ${thread.tenant.tenantProfile?.lastName ?? ""}`.trim() || "Tenant";

    await db.notification.create({
      data: {
        userId: recipientId,
        type: "MESSAGE_RECEIVED",
        title: `New message from ${senderName}`,
        body: thread.subject ?? parsed.data.body.slice(0, 80),
        link: `/${session.user.role === "LANDLORD" ? "tenant" : "landlord"}/messages/${params.id}`,
      },
    });

    return NextResponse.json(message, { status: 201 });
  } catch (err) {
    console.error("[POST /api/messages/threads/[id]/messages]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
