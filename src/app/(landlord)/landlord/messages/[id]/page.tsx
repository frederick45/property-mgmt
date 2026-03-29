import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { ThreadView } from "@/components/messages/ThreadView";
import { ArrowLeft } from "lucide-react";

export default async function LandlordThreadPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "LANDLORD") redirect("/login");

  const userId = session.user.id;

  const thread = await db.messageThread.findFirst({
    where: { id: params.id, landlordId: userId },
    include: {
      landlord: { select: { id: true, landlordProfile: { select: { firstName: true, lastName: true } } } },
      tenant: { select: { id: true, tenantProfile: { select: { firstName: true, lastName: true } } } },
      tenancy: { select: { id: true, unit: { select: { unitNumber: true, property: { select: { name: true } } } } } },
      maintenanceRequest: { select: { id: true, title: true, status: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        select: { id: true, body: true, senderId: true, readAt: true, createdAt: true },
      },
    },
  });

  if (!thread) notFound();

  // Mark messages from tenant as read on load
  await db.message.updateMany({
    where: { threadId: params.id, senderId: { not: userId }, readAt: null },
    data: { readAt: new Date() },
  });

  const otherName = thread.tenant.tenantProfile
    ? `${thread.tenant.tenantProfile.firstName} ${thread.tenant.tenantProfile.lastName}`
    : "Tenant";

  const threadSubject =
    thread.subject ??
    (thread.maintenanceRequest ? `Re: ${thread.maintenanceRequest.title}` : null) ??
    (thread.tenancy ? `${thread.tenancy.unit.property.name} · Unit ${thread.tenancy.unit.unitNumber}` : null) ??
    `Conversation with ${otherName}`;

  const messages = thread.messages.map((m) => ({
    ...m,
    readAt: m.readAt?.toISOString() ?? null,
    createdAt: m.createdAt.toISOString(),
  }));

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3 shrink-0">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/landlord/messages">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Inbox
          </Link>
        </Button>
        <div className="min-w-0">
          <p className="font-semibold text-sm truncate">{otherName}</p>
          <p className="text-xs text-muted-foreground truncate">{threadSubject}</p>
        </div>
      </div>

      {/* Context banner */}
      {(thread.maintenanceRequest || thread.tenancy) && (
        <div className="shrink-0 rounded-lg border bg-muted/40 px-4 py-2 text-xs text-muted-foreground flex items-center gap-2">
          {thread.maintenanceRequest && (
            <span>
              Re: maintenance request —{" "}
              <Link href={`/landlord/maintenance/${thread.maintenanceRequest.id}`} className="underline underline-offset-2">
                {thread.maintenanceRequest.title}
              </Link>
              {" "}({thread.maintenanceRequest.status})
            </span>
          )}
          {thread.tenancy && !thread.maintenanceRequest && (
            <span>
              {thread.tenancy.unit.property.name} · Unit {thread.tenancy.unit.unitNumber}
            </span>
          )}
        </div>
      )}

      {/* Thread view fills remaining space */}
      <div className="flex-1 min-h-0">
        <ThreadView
          threadId={thread.id}
          messages={messages}
          currentUserId={userId}
          otherName={otherName}
        />
      </div>
    </div>
  );
}
