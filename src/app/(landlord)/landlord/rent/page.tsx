import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { ChargeStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { syncRentCharges, deriveChargeStatus } from "@/lib/rent-service";
import { DollarSign, AlertTriangle, CheckCircle2, Clock } from "lucide-react";

export default async function LandlordRentPage() {
  const session = await getServerSession(authOptions);
  const landlordProfile = await db.landlordProfile.findUnique({
    where: { userId: session!.user.id },
  });
  if (!landlordProfile) redirect("/login");

  // Fetch all active tenancies
  const tenancies = await db.tenancy.findMany({
    where: {
      unit: { property: { landlordId: landlordProfile.id } },
    },
    include: {
      unit: { include: { property: true } },
      tenant: true,
    },
    orderBy: { startDate: "desc" },
  });

  // Sync charges for all tenancies concurrently
  await Promise.all(tenancies.map((t) => syncRentCharges(t.id)));

  // Fetch all charges with payments across portfolio
  const allCharges = await db.rentCharge.findMany({
    where: {
      tenancy: {
        unit: { property: { landlordId: landlordProfile.id } },
      },
    },
    include: {
      payments: { select: { amount: true } },
    },
    orderBy: { dueDate: "desc" },
  });

  // Portfolio summary
  let totalExpected = 0;
  let totalReceived = 0;
  let totalOverdue = 0;
  let overdueCount = 0;
  let paidCount = 0;

  for (const charge of allCharges) {
    const paid = charge.payments.reduce(
      (sum, p) => sum + Number(p.amount),
      0
    );
    const amount = Number(charge.amount);
    totalExpected += amount;
    totalReceived += paid;
    if (charge.status === "OVERDUE" || charge.status === "PARTIAL") {
      totalOverdue += amount - paid;
      if (charge.status === "OVERDUE") overdueCount++;
    }
    if (charge.status === "PAID") paidCount++;
  }

  // Per-tenancy summary rows
  const tenancySummaries = await Promise.all(
    tenancies.map(async (tenancy) => {
      const charges = allCharges.filter((c) => c.tenancyId === tenancy.id);
      const overdue = charges.filter((c) => c.status === "OVERDUE");
      const partial = charges.filter((c) => c.status === "PARTIAL");
      const pending = charges.filter((c) => c.status === "PENDING");
      const paid = charges.filter((c) => c.status === "PAID");

      const outstanding =
        [...overdue, ...partial].reduce((s, c) => {
          const p = c.payments.reduce(
            (sum, pay) => sum + Number(pay.amount),
            0
          );
          return s + Number(c.amount) - p;
        }, 0);

      // Most recent charge due date
      const latestCharge = charges[0] ?? null;

      return {
        tenancy,
        outstanding,
        overdueCount: overdue.length,
        partialCount: partial.length,
        pendingCount: pending.length,
        paidCount: paid.length,
        totalCharges: charges.length,
        latestDueDate: latestCharge?.dueDate ?? null,
        latestStatus: latestCharge?.status ?? null,
      };
    })
  );

  const summaryCards = [
    {
      label: "Total expected",
      value: `$${totalExpected.toFixed(2)}`,
      description: `Across ${allCharges.length} charges`,
      icon: DollarSign,
    },
    {
      label: "Total received",
      value: `$${totalReceived.toFixed(2)}`,
      description: `${paidCount} fully paid charges`,
      icon: CheckCircle2,
    },
    {
      label: "Outstanding",
      value: `$${totalOverdue.toFixed(2)}`,
      description: `${overdueCount} overdue charges`,
      icon: AlertTriangle,
    },
    {
      label: "Active tenancies",
      value: tenancies.filter((t) => t.status === "ACTIVE").length,
      description: "Currently renting",
      icon: Clock,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Rent overview</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Portfolio-wide rent tracking across all tenancies.
        </p>
      </div>

      {/* Summary stats */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {summaryCards.map(({ label, value, description, icon: Icon }) => (
          <Card key={label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">{label}</CardTitle>
              <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{value}</div>
              <CardDescription className="text-xs">{description}</CardDescription>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Per-tenancy table */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold">By tenancy</h2>

        {tenancySummaries.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No tenancies found.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {tenancySummaries.map(
              ({
                tenancy,
                outstanding,
                overdueCount,
                partialCount,
                paidCount,
                totalCharges,
                latestStatus,
              }) => (
                <Card key={tenancy.id}>
                  <CardContent className="py-3 px-4">
                    <div className="flex items-center justify-between gap-4">
                      {/* Tenant + property info */}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium">
                            {tenancy.tenant.firstName} {tenancy.tenant.lastName}
                          </span>
                          {latestStatus && (
                            <ChargeStatusBadge status={latestStatus} />
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {tenancy.unit.property.name} · Unit{" "}
                          {tenancy.unit.unitNumber} ·{" "}
                          <span className="lowercase">
                            ${Number(tenancy.rentAmount).toFixed(0)}/
                            {tenancy.rentFrequency.toLowerCase()}
                          </span>
                        </p>
                      </div>

                      {/* Right: outstanding + link */}
                      <div className="shrink-0 text-right flex flex-col items-end gap-1">
                        {outstanding > 0 ? (
                          <span className="text-sm font-semibold text-destructive">
                            ${outstanding.toFixed(2)} due
                          </span>
                        ) : (
                          <span className="text-sm text-muted-foreground">
                            Up to date
                          </span>
                        )}
                        <div className="text-xs text-muted-foreground">
                          {paidCount}/{totalCharges} paid
                          {overdueCount > 0 && (
                            <span className="text-destructive ml-2">
                              {overdueCount} overdue
                            </span>
                          )}
                          {partialCount > 0 && (
                            <span className="text-yellow-600 ml-2">
                              {partialCount} partial
                            </span>
                          )}
                        </div>
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/landlord/tenancies/${tenancy.id}`}>
                            View charges
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
