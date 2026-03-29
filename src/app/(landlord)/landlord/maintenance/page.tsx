import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import {
  MaintenanceStatusBadge,
  MaintenancePriorityBadge,
} from "@/components/ui/badge";
import { MaintenanceFilters } from "@/components/maintenance/MaintenanceFilters";
import { ChevronRight } from "lucide-react";
import { MaintenanceStatus } from "@prisma/client";
import { CATEGORY_LABELS } from "@/lib/maintenance-constants";

interface Props {
  searchParams: { status?: string; propertyId?: string; unitId?: string };
}

export default async function LandlordMaintenancePage({ searchParams }: Props) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "LANDLORD") redirect("/login");

  const landlordProfile = await db.landlordProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!landlordProfile) redirect("/login");

  const { status, propertyId, unitId } = searchParams;

  const properties = await db.property.findMany({
    where: { landlordId: landlordProfile.id },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  const requests = await db.maintenanceRequest.findMany({
    where: {
      unit: {
        property: { landlordId: landlordProfile.id },
        ...(propertyId ? { propertyId } : {}),
        ...(unitId ? { id: unitId } : {}),
      },
      ...(status ? { status: status as MaintenanceStatus } : {}),
    },
    include: {
      unit: {
        include: {
          property: { select: { id: true, name: true } },
        },
      },
      tenant: {
        select: { firstName: true, lastName: true },
      },
      _count: { select: { comments: true, internalNotes: true } },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  // Stats
  const openCount = requests.filter((r) => r.status === "OPEN").length;
  const inProgressCount = requests.filter((r) => r.status === "IN_PROGRESS").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Maintenance</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Requests across your portfolio.
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Total", value: requests.length },
          { label: "Open", value: openCount },
          { label: "In Progress", value: inProgressCount },
          { label: "Properties", value: properties.length },
        ].map(({ label, value }) => (
          <Card key={label}>
            <CardContent className="py-4 px-5">
              <p className="text-2xl font-bold">{value}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <MaintenanceFilters properties={properties} />

      {/* Request list */}
      {requests.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No maintenance requests match your filters.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {requests.map((r) => (
            <Link key={r.id} href={`/landlord/maintenance/${r.id}`} className="block">
              <Card className="hover:bg-muted/30 transition-colors">
                <CardContent className="py-4 px-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-xs text-muted-foreground">
                          {CATEGORY_LABELS[r.category] ?? r.category}
                        </span>
                        <MaintenancePriorityBadge priority={r.priority} />
                      </div>
                      <p className="font-medium text-sm truncate">{r.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {r.unit.property.name} · Unit {r.unit.unitNumber} ·{" "}
                        {r.tenant.firstName} {r.tenant.lastName} ·{" "}
                        {new Date(r.createdAt).toLocaleDateString("en-AU", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                        {r._count.comments > 0 &&
                          ` · ${r._count.comments} comment${r._count.comments !== 1 ? "s" : ""}`}
                        {r._count.internalNotes > 0 &&
                          ` · ${r._count.internalNotes} note${r._count.internalNotes !== 1 ? "s" : ""}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <MaintenanceStatusBadge status={r.status} />
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
