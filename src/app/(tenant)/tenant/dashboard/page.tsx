import { getServerSession } from "next-auth";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChargeStatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Home,
  Calendar,
  DollarSign,
  Wrench,
  AlertTriangle,
  MessageSquare,
  FileText,
  ChevronRight,
} from "lucide-react";

const DOC_TYPE_LABELS: Record<string, string> = {
  LEASE_AGREEMENT: "Lease Agreement",
  INSPECTION_REPORT: "Inspection Report",
  INVOICE: "Invoice",
  RECEIPT: "Receipt",
  NOTICE: "Notice",
  INSURANCE: "Insurance",
  COMPLIANCE: "Compliance",
  OTHER: "Document",
};

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0)
    return date.toLocaleTimeString("en-AU", {
      hour: "numeric",
      minute: "2-digit",
    });
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7)
    return date.toLocaleDateString("en-AU", { weekday: "short" });
  return date.toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}

export default async function TenantDashboardPage() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const tenantProfile = await db.tenantProfile.findUnique({
    where: { userId },
    include: {
      tenancies: {
        where: { status: "ACTIVE" },
        include: {
          unit: { include: { property: true } },
          rentCharges: {
            where: { status: { in: ["OVERDUE", "PARTIAL", "PENDING"] } },
            include: { payments: { select: { amount: true } } },
            orderBy: { dueDate: "asc" },
            take: 1,
          },
        },
        take: 1,
      },
    },
  });

  if (!tenantProfile) {
    return (
      <div className="text-muted-foreground text-sm">
        Profile not found. Please contact your landlord.
      </div>
    );
  }

  const activeTenancy = tenantProfile.tenancies[0] ?? null;

  // Fetch remaining data in parallel (only when there is an active tenancy)
  const [outstandingCharges, openMaintenanceCount, recentThreads, recentDocs] =
    await Promise.all([
      activeTenancy
        ? db.rentCharge.findMany({
            where: {
              tenancyId: activeTenancy.id,
              status: { in: ["OVERDUE", "PARTIAL"] },
            },
            include: { payments: { select: { amount: true } } },
          })
        : Promise.resolve([]),

      activeTenancy
        ? db.maintenanceRequest.count({
            where: {
              tenantId: tenantProfile.id,
              status: { in: ["OPEN", "IN_PROGRESS"] },
            },
          })
        : Promise.resolve(0),

      activeTenancy
        ? db.messageThread.findMany({
            where: { tenantId: userId },
            include: {
              landlord: {
                select: {
                  landlordProfile: {
                    select: { firstName: true, lastName: true },
                  },
                },
              },
              messages: {
                orderBy: { createdAt: "desc" },
                take: 1,
                select: {
                  body: true,
                  senderId: true,
                  readAt: true,
                  createdAt: true,
                },
              },
            },
            orderBy: { updatedAt: "desc" },
            take: 3,
          })
        : Promise.resolve([]),

      activeTenancy
        ? db.document.findMany({
            where: {
              visibility: "SHARED",
              OR: [
                { tenancyId: activeTenancy.id },
                { unitId: activeTenancy.unit.id },
                { propertyId: activeTenancy.unit.property.id },
              ],
            },
            select: { id: true, name: true, type: true, createdAt: true },
            orderBy: { createdAt: "desc" },
            take: 3,
          })
        : Promise.resolve([]),
    ]);

  const totalOutstanding = outstandingCharges.reduce((sum, c) => {
    const paid = c.payments.reduce((s, p) => s + Number(p.amount), 0);
    return sum + Number(c.amount) - paid;
  }, 0);

  const currentCharge = activeTenancy?.rentCharges[0] ?? null;

  const unreadMessageCount = recentThreads.filter(
    (t) => t.messages[0] && t.messages[0].senderId !== userId && !t.messages[0].readAt
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold">
          Welcome, {tenantProfile.firstName}
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Here&apos;s your tenancy at a glance.
        </p>
      </div>

      {!activeTenancy ? (
        /* ── No tenancy state ── */
        <Card>
          <CardContent className="pt-2 pb-2">
            <EmptyState
              icon={Home}
              title="No active tenancy"
              description="Your landlord hasn't set up your tenancy yet. Contact them for access."
            />
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Overdue alert */}
          {outstandingCharges.some((c) => c.status === "OVERDUE") && (
            <Card className="border-destructive/40 bg-destructive/5">
              <CardContent className="flex items-center justify-between py-3 px-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
                  <span className="text-sm font-medium text-destructive">
                    Rent overdue — ${totalOutstanding.toFixed(2)} outstanding
                  </span>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/tenant/rent">View</Link>
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Unread messages alert */}
          {unreadMessageCount > 0 && (
            <Card className="border-blue-200 bg-blue-50/50">
              <CardContent className="flex items-center justify-between py-3 px-4">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-blue-600 shrink-0" />
                  <span className="text-sm font-medium text-blue-700">
                    {unreadMessageCount} unread{" "}
                    {unreadMessageCount === 1 ? "message" : "messages"} from
                    your landlord
                  </span>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/tenant/messages">View</Link>
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Stat cards */}
          <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Property</CardTitle>
                <Home className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-sm font-semibold truncate">
                  {activeTenancy.unit.property.name}
                </div>
                <CardDescription className="text-xs">
                  Unit {activeTenancy.unit.unitNumber}
                </CardDescription>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Rent</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  ${Number(activeTenancy.rentAmount).toFixed(0)}
                </div>
                <CardDescription className="text-xs">
                  per {activeTenancy.rentFrequency.toLowerCase()}
                </CardDescription>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Start Date</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-sm font-semibold">
                  {activeTenancy.startDate.toLocaleDateString("en-AU", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </div>
                <CardDescription className="text-xs">
                  Tenancy start
                </CardDescription>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">
                  Maintenance
                </CardTitle>
                <Wrench className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{openMaintenanceCount}</div>
                <CardDescription className="text-xs">
                  Open requests
                </CardDescription>
              </CardContent>
            </Card>
          </div>

          {/* Rent + Messages panels */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Current rent status */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Rent status</CardTitle>
                <CardDescription>Most recent charge</CardDescription>
              </CardHeader>
              <CardContent>
                {currentCharge ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">
                        ${Number(currentCharge.amount).toFixed(2)}
                      </span>
                      <ChargeStatusBadge status={currentCharge.status} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Due{" "}
                      {currentCharge.dueDate.toLocaleDateString("en-AU", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                    {totalOutstanding > 0 && (
                      <p className="text-xs text-destructive font-medium">
                        ${totalOutstanding.toFixed(2)} total outstanding
                      </p>
                    )}
                    <Button variant="outline" size="sm" asChild>
                      <Link href="/tenant/rent">View full history</Link>
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">
                      All charges up to date.
                    </p>
                    <Button variant="outline" size="sm" asChild>
                      <Link href="/tenant/rent">View history</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent messages */}
            <Card className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Messages</CardTitle>
                  <Button variant="ghost" size="sm" asChild className="-mr-2">
                    <Link
                      href="/tenant/messages"
                      className="flex items-center gap-1 text-xs text-muted-foreground"
                    >
                      View all
                      <ChevronRight className="h-3 w-3" />
                    </Link>
                  </Button>
                </div>
                <CardDescription>
                  Conversations with your landlord
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1 pt-0">
                {recentThreads.length === 0 ? (
                  <EmptyState
                    icon={MessageSquare}
                    title="No conversations yet"
                    description="Messages from your landlord will appear here."
                    className="py-4"
                  />
                ) : (
                  <ul className="divide-y">
                    {recentThreads.map((thread) => {
                      const lastMsg = thread.messages[0] ?? null;
                      const isUnread =
                        lastMsg &&
                        lastMsg.senderId !== userId &&
                        !lastMsg.readAt;
                      const landlordName = thread.landlord.landlordProfile
                        ? `${thread.landlord.landlordProfile.firstName} ${thread.landlord.landlordProfile.lastName}`
                        : "Landlord";

                      return (
                        <li key={thread.id}>
                          <Link
                            href={`/tenant/messages/${thread.id}`}
                            className="flex items-start gap-3 py-2.5 hover:bg-muted/40 transition-colors rounded-md px-1"
                          >
                            <span
                              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                isUnread ? "bg-blue-500" : "bg-transparent"
                              }`}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-sm truncate ${
                                    isUnread ? "font-semibold" : "font-medium"
                                  }`}
                                >
                                  {landlordName}
                                </span>
                                {lastMsg && (
                                  <span className="text-xs text-muted-foreground shrink-0">
                                    {formatMessageTime(lastMsg.createdAt.toISOString())}
                                  </span>
                                )}
                              </div>
                              {lastMsg && (
                                <p
                                  className={`text-xs truncate mt-0.5 ${
                                    isUnread
                                      ? "text-foreground"
                                      : "text-muted-foreground"
                                  }`}
                                >
                                  {lastMsg.body.length > 70
                                    ? lastMsg.body.slice(0, 70) + "…"
                                    : lastMsg.body}
                                </p>
                              )}
                            </div>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recent documents */}
          {recentDocs.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Recent Documents</CardTitle>
                  <Button variant="ghost" size="sm" asChild className="-mr-2">
                    <Link
                      href="/tenant/documents"
                      className="flex items-center gap-1 text-xs text-muted-foreground"
                    >
                      View all
                      <ChevronRight className="h-3 w-3" />
                    </Link>
                  </Button>
                </div>
                <CardDescription>
                  Shared by your landlord
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <ul className="divide-y">
                  {recentDocs.map((doc) => (
                    <li key={doc.id}>
                      <Link
                        href="/tenant/documents"
                        className="flex items-center gap-3 py-2.5 hover:bg-muted/40 transition-colors rounded-md px-1"
                      >
                        <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">
                            {doc.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {DOC_TYPE_LABELS[doc.type] ?? doc.type} ·{" "}
                            {doc.createdAt.toLocaleDateString("en-AU", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
