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
import { EmptyState } from "@/components/ui/empty-state";
import {
  MaintenanceStatusBadge,
  MaintenancePriorityBadge,
} from "@/components/ui/badge";
import {
  Building2,
  Users,
  Wrench,
  AlertTriangle,
  MessageSquare,
  ChevronRight,
  Home,
  ArrowRight,
  BarChart3,
} from "lucide-react";

function formatAge(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}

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
  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
  });
}

async function getLandlordDashboardData(
  landlordProfileId: string,
  userId: string
) {
  const [
    propertyCount,
    units,
    activeTenantsCount,
    openMaintenanceCount,
    overdueCharges,
    recentMaintenance,
    recentThreads,
    unreadMessageCount,
  ] = await Promise.all([
    db.property.count({ where: { landlordId: landlordProfileId } }),

    db.unit.findMany({
      where: { property: { landlordId: landlordProfileId } },
      select: {
        id: true,
        tenancies: {
          where: { status: "ACTIVE" },
          select: { id: true },
          take: 1,
        },
      },
    }),

    db.tenancy.count({
      where: {
        status: "ACTIVE",
        unit: { property: { landlordId: landlordProfileId } },
      },
    }),

    db.maintenanceRequest.count({
      where: {
        status: { in: ["OPEN", "IN_PROGRESS"] },
        unit: { property: { landlordId: landlordProfileId } },
      },
    }),

    db.rentCharge.findMany({
      where: {
        status: { in: ["OVERDUE", "PARTIAL"] },
        tenancy: {
          unit: { property: { landlordId: landlordProfileId } },
        },
      },
      include: { payments: { select: { amount: true } } },
    }),

    // 5 most recent open/in-progress maintenance requests
    db.maintenanceRequest.findMany({
      where: {
        status: { in: ["OPEN", "IN_PROGRESS"] },
        unit: { property: { landlordId: landlordProfileId } },
      },
      include: {
        unit: {
          include: { property: { select: { name: true } } },
        },
        tenant: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),

    // 5 most recently active message threads
    db.messageThread.findMany({
      where: { landlordId: userId },
      include: {
        tenant: {
          select: {
            id: true,
            tenantProfile: { select: { firstName: true, lastName: true } },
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
      take: 5,
    }),

    db.message.count({
      where: {
        thread: { landlordId: userId },
        senderId: { not: userId },
        readAt: null,
      },
    }),
  ]);

  const totalUnits = units.length;
  const occupiedUnits = units.filter((u) => u.tenancies.length > 0).length;

  const overdueCount = overdueCharges.filter(
    (c) => c.status === "OVERDUE"
  ).length;
  const totalOutstanding = overdueCharges.reduce((sum, c) => {
    const paid = c.payments.reduce((s, p) => s + Number(p.amount), 0);
    return sum + Number(c.amount) - paid;
  }, 0);

  return {
    propertyCount,
    totalUnits,
    occupiedUnits,
    activeTenantsCount,
    openMaintenanceCount,
    overdueCount,
    totalOutstanding,
    recentMaintenance,
    recentThreads,
    unreadMessageCount,
  };
}

export default async function LandlordDashboardPage() {
  const session = await getServerSession(authOptions);

  const landlordProfile = await db.landlordProfile.findUnique({
    where: { userId: session!.user.id },
  });

  if (!landlordProfile) {
    return (
      <div className="text-muted-foreground text-sm">
        Profile not found. Please contact support.
      </div>
    );
  }

  const data = await getLandlordDashboardData(
    landlordProfile.id,
    session!.user.id
  );

  const occupancyPct =
    data.totalUnits > 0
      ? Math.round((data.occupiedUnits / data.totalUnits) * 100)
      : 0;

  const statCards = [
    {
      label: "Properties",
      value: data.propertyCount,
      description: "In your portfolio",
      icon: Building2,
      href: "/landlord/properties",
    },
    {
      label: "Occupancy",
      value: `${occupancyPct}%`,
      description: `${data.occupiedUnits} of ${data.totalUnits} units`,
      icon: BarChart3,
      href: "/landlord/properties",
    },
    {
      label: "Active Tenants",
      value: data.activeTenantsCount,
      description: "Current tenancies",
      icon: Users,
      href: "/landlord/tenants",
    },
    {
      label: "Open Maintenance",
      value: data.openMaintenanceCount,
      description: "Needs attention",
      icon: Wrench,
      href: "/landlord/maintenance",
    },
  ];

  const isNewUser = data.propertyCount === 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold">
          Welcome back, {landlordProfile.firstName}
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Here&apos;s an overview of your portfolio.
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {statCards.map(({ label, value, description, icon: Icon, href }) => (
          <Link key={label} href={href} className="block">
            <Card className="hover:bg-muted/30 transition-colors h-full">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">{label}</CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{value}</div>
                <CardDescription className="text-xs">
                  {description}
                </CardDescription>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Alert bar */}
      <div className="space-y-2">
        {data.overdueCount > 0 && (
          <Card className="border-destructive/40 bg-destructive/5">
            <CardContent className="flex items-center justify-between py-3 px-4">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
                <div>
                  <p className="text-sm font-medium text-destructive">
                    {data.overdueCount} overdue rent{" "}
                    {data.overdueCount === 1 ? "charge" : "charges"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    ${data.totalOutstanding.toFixed(2)} total outstanding
                  </p>
                </div>
              </div>
              <Button variant="destructive" size="sm" asChild>
                <Link href="/landlord/rent">View rent</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {data.unreadMessageCount > 0 && (
          <Card className="border-blue-200 bg-blue-50/50">
            <CardContent className="flex items-center justify-between py-3 px-4">
              <div className="flex items-center gap-3">
                <MessageSquare className="h-4 w-4 text-blue-600 shrink-0" />
                <p className="text-sm font-medium text-blue-700">
                  {data.unreadMessageCount} unread{" "}
                  {data.unreadMessageCount === 1 ? "message" : "messages"}
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/landlord/messages">View messages</Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Main content */}
      {isNewUser ? (
        /* ── Getting-started guide for new landlords ── */
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Get started</CardTitle>
            <CardDescription>
              Set up your portfolio in three steps.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-4">
              {[
                {
                  step: 1,
                  title: "Add your first property",
                  description:
                    "Enter the address and details for each building you manage.",
                  href: "/landlord/properties/new",
                  label: "Add property",
                },
                {
                  step: 2,
                  title: "Create tenant accounts",
                  description:
                    "Add a login for each tenant so they can access the portal.",
                  href: "/landlord/tenants/new",
                  label: "Add tenant",
                },
                {
                  step: 3,
                  title: "Create a tenancy",
                  description:
                    "Link a tenant to a unit, set the rent amount and start date.",
                  href: "/landlord/tenancies/new",
                  label: "Create tenancy",
                },
              ].map(({ step, title, description, href, label }) => (
                <li key={step} className="flex items-start gap-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    {step}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {description}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" asChild className="shrink-0">
                    <Link href={href}>
                      {label}
                      <ArrowRight className="ml-1 h-3 w-3" />
                    </Link>
                  </Button>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      ) : (
        /* ── Recent activity panels ── */
        <div className="grid gap-4 md:grid-cols-2">
          {/* Recent Maintenance */}
          <Card className="flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Recent Maintenance</CardTitle>
                <Button variant="ghost" size="sm" asChild className="-mr-2">
                  <Link
                    href="/landlord/maintenance"
                    className="flex items-center gap-1 text-xs text-muted-foreground"
                  >
                    View all
                    <ChevronRight className="h-3 w-3" />
                  </Link>
                </Button>
              </div>
              <CardDescription>Open and in-progress requests</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 pt-0">
              {data.recentMaintenance.length === 0 ? (
                <EmptyState
                  icon={Wrench}
                  title="No open requests"
                  description="All maintenance is resolved."
                  className="py-6"
                />
              ) : (
                <ul className="space-y-2">
                  {data.recentMaintenance.map((r) => (
                    <li key={r.id}>
                      <Link
                        href={`/landlord/maintenance/${r.id}`}
                        className="flex items-start justify-between gap-2 rounded-md p-2 hover:bg-muted/40 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                            <MaintenancePriorityBadge priority={r.priority} />
                            <MaintenanceStatusBadge status={r.status} />
                          </div>
                          <p className="text-sm font-medium truncate">
                            {r.title}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {r.unit.property.name} · Unit {r.unit.unitNumber} ·{" "}
                            {r.tenant.firstName} {r.tenant.lastName}
                          </p>
                        </div>
                        <span className="text-xs text-muted-foreground shrink-0 mt-0.5">
                          {formatAge(r.createdAt)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Recent Messages */}
          <Card className="flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Recent Messages</CardTitle>
                <Button variant="ghost" size="sm" asChild className="-mr-2">
                  <Link
                    href="/landlord/messages"
                    className="flex items-center gap-1 text-xs text-muted-foreground"
                  >
                    View all
                    <ChevronRight className="h-3 w-3" />
                  </Link>
                </Button>
              </div>
              <CardDescription>Latest tenant conversations</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 pt-0">
              {data.recentThreads.length === 0 ? (
                <EmptyState
                  icon={MessageSquare}
                  title="No conversations yet"
                  description="Messages with tenants will appear here."
                  action={{ label: "New message", href: "/landlord/messages/new" }}
                  className="py-6"
                />
              ) : (
                <ul className="divide-y">
                  {data.recentThreads.map((thread) => {
                    const lastMsg = thread.messages[0] ?? null;
                    const isUnread =
                      lastMsg &&
                      lastMsg.senderId !== session!.user.id &&
                      !lastMsg.readAt;
                    const tenantName = thread.tenant.tenantProfile
                      ? `${thread.tenant.tenantProfile.firstName} ${thread.tenant.tenantProfile.lastName}`
                      : "Tenant";

                    return (
                      <li key={thread.id}>
                        <Link
                          href={`/landlord/messages/${thread.id}`}
                          className="flex items-start gap-3 py-2.5 hover:bg-muted/40 transition-colors rounded-md px-1"
                        >
                          {/* Unread indicator */}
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
                                {tenantName}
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
      )}

      {/* Quick links (shown alongside activity panels once portfolio exists) */}
      {!isNewUser && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Add property", href: "/landlord/properties/new", icon: Building2 },
            { label: "Add tenant", href: "/landlord/tenants/new", icon: Users },
            { label: "Track rent", href: "/landlord/rent", icon: Home },
            { label: "New message", href: "/landlord/messages/new", icon: MessageSquare },
          ].map(({ label, href, icon: Icon }) => (
            <Button
              key={label}
              variant="outline"
              size="sm"
              asChild
              className="justify-start gap-2"
            >
              <Link href={href}>
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </Link>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
