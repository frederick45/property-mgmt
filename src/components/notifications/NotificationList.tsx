"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Bell,
  Wrench,
  FileText,
  MessageSquare,
  DollarSign,
  CheckCheck,
} from "lucide-react";

const TYPE_ICONS: Record<string, React.ElementType> = {
  MESSAGE_RECEIVED: MessageSquare,
  MAINTENANCE_NEW: Wrench,
  MAINTENANCE_STATUS: Wrench,
  MAINTENANCE_COMMENT: Wrench,
  DOCUMENT_SHARED: FileText,
  RENT_DUE: DollarSign,
  RENT_OVERDUE: DollarSign,
};

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

interface Props {
  notifications: NotificationItem[];
}

function formatDate(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return d.toLocaleDateString("en-AU", { weekday: "short" });
  return d.toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}

export function NotificationList({ notifications }: Props) {
  const router = useRouter();
  const [items, setItems] = useState(notifications);
  const [markingAll, setMarkingAll] = useState(false);

  const unreadCount = items.filter((n) => !n.readAt).length;

  async function markRead(id: string) {
    const res = await fetch(`/api/notifications/${id}/read`, { method: "PATCH" });
    if (res.ok) {
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n))
      );
      router.refresh();
    }
  }

  async function markAllRead() {
    setMarkingAll(true);
    try {
      const res = await fetch("/api/notifications/read-all", { method: "POST" });
      if (res.ok) {
        const now = new Date().toISOString();
        setItems((prev) => prev.map((n) => (n.readAt ? n : { ...n, readAt: now })));
        router.refresh();
      }
    } finally {
      setMarkingAll(false);
    }
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <Bell className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No notifications yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {unreadCount > 0 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            {unreadCount} unread
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={markAllRead}
            disabled={markingAll}
            className="gap-1.5"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            {markingAll ? "Marking…" : "Mark all as read"}
          </Button>
        </div>
      )}

      <div className="divide-y rounded-lg border overflow-hidden">
        {items.map((item) => {
          const Icon = TYPE_ICONS[item.type] ?? Bell;
          const isUnread = !item.readAt;

          const content = (
            <div
              className={`flex items-start gap-3 px-4 py-3 transition-colors ${
                isUnread ? "bg-blue-50/60 hover:bg-blue-50" : "bg-background hover:bg-muted/30"
              }`}
              onClick={() => isUnread && markRead(item.id)}
            >
              <div className={`mt-0.5 shrink-0 rounded-full p-1.5 ${isUnread ? "bg-blue-100" : "bg-muted"}`}>
                <Icon className={`h-3.5 w-3.5 ${isUnread ? "text-blue-600" : "text-muted-foreground"}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className={`text-sm ${isUnread ? "font-semibold" : "font-medium"}`}>
                    {item.title}
                  </p>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {formatDate(item.createdAt)}
                  </span>
                </div>
                {item.body && (
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{item.body}</p>
                )}
              </div>
              {isUnread && (
                <span className="mt-1.5 shrink-0 h-2 w-2 rounded-full bg-blue-500" />
              )}
            </div>
          );

          return item.link ? (
            <Link key={item.id} href={item.link} className="block">
              {content}
            </Link>
          ) : (
            <div key={item.id} className="cursor-pointer">
              {content}
            </div>
          );
        })}
      </div>
    </div>
  );
}
