import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  MaintenanceStatusBadge,
  MaintenancePriorityBadge,
} from "@/components/ui/badge";
import { Plus, ChevronRight } from "lucide-react";
import { CATEGORY_LABELS } from "@/lib/maintenance-constants";

export default async function TenantMaintenancePage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "TENANT") redirect("/login");

  const tenantProfile = await db.tenantProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!tenantProfile) redirect("/login");

  const hasActiveTenancy = await db.tenancy.findFirst({
    where: { tenantId: tenantProfile.id, status: "ACTIVE" },
    select: { id: true },
  });

  const requests = await db.maintenanceRequest.findMany({
    where: { tenantId: tenantProfile.id },
    include: {
      unit: { include: { property: { select: { name: true } } } },
      _count: { select: { comments: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Maintenance</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Your maintenance requests and their status.
          </p>
        </div>
        {hasActiveTenancy && (
          <Button asChild size="sm">
            <Link href="/tenant/maintenance/new">
              <Plus className="h-4 w-4 mr-1" />
              New request
            </Link>
          </Button>
        )}
      </div>

      {!hasActiveTenancy && (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            You don&apos;t have an active tenancy. Contact your landlord for access.
          </CardContent>
        </Card>
      )}

      {hasActiveTenancy && requests.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No maintenance requests yet.{" "}
            <Link href="/tenant/maintenance/new" className="text-foreground underline underline-offset-2">
              Submit your first request.
            </Link>
          </CardContent>
        </Card>
      )}

      {requests.map((r) => (
        <Link key={r.id} href={`/tenant/maintenance/${r.id}`} className="block">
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
                    {new Date(r.createdAt).toLocaleDateString("en-AU", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                    {r._count.comments > 0 && ` · ${r._count.comments} comment${r._count.comments !== 1 ? "s" : ""}`}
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
  );
}
