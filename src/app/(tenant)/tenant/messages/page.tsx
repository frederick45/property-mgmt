import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { ThreadList } from "@/components/messages/ThreadList";
import { NewThreadButton } from "@/components/messages/NewThreadButton";

export default async function TenantMessagesPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "TENANT") redirect("/login");

  const userId = session.user.id;

  // Find active tenancy to get the landlord's userId for "New message"
  const tenantProfile = await db.tenantProfile.findUnique({
    where: { userId },
    select: { id: true },
  });

  const activeTenancy = tenantProfile
    ? await db.tenancy.findFirst({
        where: { tenantId: tenantProfile.id, status: "ACTIVE" },
        include: {
          unit: {
            include: {
              property: {
                include: { landlord: { include: { user: { select: { id: true } } } } },
              },
            },
          },
        },
      })
    : null;

  const landlordUserId = activeTenancy?.unit.property.landlord.user.id ?? null;

  const rawThreads = await db.messageThread.findMany({
    where: { tenantId: userId },
    include: {
      landlord: { select: { id: true, landlordProfile: { select: { firstName: true, lastName: true } } } },
      tenant: { select: { id: true, tenantProfile: { select: { firstName: true, lastName: true } } } },
      tenancy: { select: { id: true, unit: { select: { unitNumber: true, property: { select: { name: true } } } } } },
      maintenanceRequest: { select: { id: true, title: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true, body: true, senderId: true, readAt: true, createdAt: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const threads = rawThreads.map((t) => ({
    ...t,
    updatedAt: t.updatedAt.toISOString(),
    createdAt: t.createdAt.toISOString(),
    lastMessage: t.messages[0]
      ? { ...t.messages[0], readAt: t.messages[0].readAt?.toISOString() ?? null, createdAt: t.messages[0].createdAt.toISOString() }
      : null,
    unreadIndicator: t.messages[0]
      ? t.messages[0].senderId !== userId && t.messages[0].readAt === null
      : false,
  }));

  const unreadCount = threads.filter((t) => t.unreadIndicator).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Messages</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {unreadCount > 0
              ? `${unreadCount} unread message${unreadCount !== 1 ? "s" : ""}`
              : "Conversations with your landlord."}
          </p>
        </div>
        {landlordUserId && <NewThreadButton landlordUserId={landlordUserId} />}
      </div>

      {!activeTenancy && (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            You don&apos;t have an active tenancy. Contact your landlord for access.
          </CardContent>
        </Card>
      )}

      {activeTenancy && (
        <ThreadList threads={threads} currentUserId={userId} basePath="/tenant/messages" />
      )}
    </div>
  );
}
