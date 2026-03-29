import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { LandlordNav } from "@/components/layout/LandlordNav";

export default async function LandlordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  // Double-check: should already be caught by middleware
  if (!session || session.user.role !== "LANDLORD") {
    redirect("/login");
  }

  const userId = session.user.id;

  // Fetch unread counts for nav badges in parallel
  const [unreadMessages, unreadNotifications] = await Promise.all([
    // Count threads where the tenant has sent unread messages
    db.message.count({
      where: {
        thread: { landlordId: userId },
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
      <LandlordNav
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
