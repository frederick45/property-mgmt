import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { ThreadList } from "@/components/messages/ThreadList";
import { Plus } from "lucide-react";

export default async function LandlordMessagesPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "LANDLORD") redirect("/login");

  const userId = session.user.id;

  const rawThreads = await db.messageThread.findMany({
    where: { landlordId: userId },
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
              ? `${unreadCount} unread conversation${unreadCount !== 1 ? "s" : ""}`
              : "Conversations with your tenants."}
          </p>
        </div>
        <Button asChild size="sm">
          <Link href="/landlord/messages/new">
            <Plus className="h-4 w-4 mr-1" />
            New message
          </Link>
        </Button>
      </div>

      <ThreadList threads={threads} currentUserId={userId} basePath="/landlord/messages" />
    </div>
  );
}
