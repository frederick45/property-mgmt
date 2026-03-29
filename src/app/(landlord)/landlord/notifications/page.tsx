import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { NotificationList, type NotificationItem } from "@/components/notifications/NotificationList";

export default async function LandlordNotificationsPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "LANDLORD") redirect("/login");

  const rawNotifications = await db.notification.findMany({
    where: { userId: session.user.id },
    orderBy: [{ readAt: "asc" }, { createdAt: "desc" }],
    take: 100,
  });

  const notifications: NotificationItem[] = rawNotifications.map((n) => ({
    id: n.id,
    type: n.type,
    title: n.title,
    body: n.body,
    link: n.link,
    readAt: n.readAt?.toISOString() ?? null,
    createdAt: n.createdAt.toISOString(),
  }));

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Notifications</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {unreadCount > 0
            ? `${unreadCount} unread notification${unreadCount !== 1 ? "s" : ""}`
            : "You're all caught up."}
        </p>
      </div>
      <NotificationList notifications={notifications} />
    </div>
  );
}
