"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { MessageSquare } from "lucide-react";

interface LastMessage {
  id: string;
  body: string;
  senderId: string;
  readAt: string | null;
  createdAt: string;
}

interface ThreadSummary {
  id: string;
  subject: string | null;
  landlordId: string;
  tenantId: string;
  landlord: { id: string; landlordProfile: { firstName: string; lastName: string } | null };
  tenant: { id: string; tenantProfile: { firstName: string; lastName: string } | null };
  tenancy: { id: string; unit: { unitNumber: string; property: { name: string } } } | null;
  maintenanceRequest: { id: string; title: string } | null;
  lastMessage: LastMessage | null;
  unreadIndicator: boolean;
  updatedAt: string;
}

interface Props {
  threads: ThreadSummary[];
  currentUserId: string;
  basePath: string; // "/landlord/messages" or "/tenant/messages"
}

function formatRelativeDate(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return date.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" });
  }
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) {
    return date.toLocaleDateString("en-AU", { weekday: "short" });
  }
  return date.toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}

export function ThreadList({ threads, currentUserId, basePath }: Props) {
  if (threads.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <MessageSquare className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No conversations yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="divide-y rounded-lg border overflow-hidden">
      {threads.map((thread) => {
        const isUnread = thread.lastMessage
          ? thread.lastMessage.senderId !== currentUserId && !thread.lastMessage.readAt
          : false;

        // Display name of the other participant
        const otherName =
          thread.landlordId === currentUserId
            ? thread.tenant.tenantProfile
              ? `${thread.tenant.tenantProfile.firstName} ${thread.tenant.tenantProfile.lastName}`
              : "Tenant"
            : thread.landlord.landlordProfile
            ? `${thread.landlord.landlordProfile.firstName} ${thread.landlord.landlordProfile.lastName}`
            : "Landlord";

        const contextLabel =
          thread.subject ??
          (thread.maintenanceRequest
            ? `Re: ${thread.maintenanceRequest.title}`
            : thread.tenancy
            ? `${thread.tenancy.unit.property.name} · Unit ${thread.tenancy.unit.unitNumber}`
            : "General");

        const preview = thread.lastMessage?.body ?? "No messages yet";
        const timestamp = thread.lastMessage?.createdAt ?? thread.updatedAt;

        return (
          <Link key={thread.id} href={`${basePath}/${thread.id}`} className="block bg-background hover:bg-muted/40 transition-colors">
            <div className="flex items-start gap-3 px-4 py-3">
              {/* Unread dot */}
              <div className="mt-1.5 shrink-0">
                {isUnread ? (
                  <span className="block h-2.5 w-2.5 rounded-full bg-blue-500" />
                ) : (
                  <span className="block h-2.5 w-2.5" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-sm truncate ${isUnread ? "font-semibold" : "font-medium"}`}>
                    {otherName}
                  </span>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {formatRelativeDate(timestamp)}
                  </span>
                </div>
                <p className={`text-xs truncate mt-0.5 ${isUnread ? "text-foreground font-medium" : "text-muted-foreground"}`}>
                  {contextLabel}
                </p>
                <p className="text-xs text-muted-foreground truncate mt-0.5">
                  {preview.length > 80 ? preview.slice(0, 80) + "…" : preview}
                </p>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
