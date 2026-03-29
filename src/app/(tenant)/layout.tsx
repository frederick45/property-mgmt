import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { TenantNav } from "@/components/layout/TenantNav";

export default async function TenantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  // Double-check: should already be caught by middleware
  if (!session || session.user.role !== "TENANT") {
    redirect("/login");
  }

  const userId = session.user.id;

  const [unreadMessages, unreadNotifications] = await Promise.all([
    db.message.count({
      where: {
        thread: { tenantId: userId },
        senderId: { not: userId },
        readAt: null,
      },
    }),
    db.notification.count({
      where: { userId, readAt: null },
    }),
  ]);

  return (
    <div className="min-h-screen">
      <TenantNav
        userName={session.user.name ?? session.user.email}
        unreadMessages={unreadMessages}
        unreadNotifications={unreadNotifications}
      />
      {/* Offset for fixed sidebar on desktop, fixed header on mobile */}
      <main className="md:pl-60 pt-14 md:pt-0">
        <div className="p-4 md:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
