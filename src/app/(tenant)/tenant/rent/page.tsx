import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChargeStatusBadge } from "@/components/ui/badge";
import { ChargeList, type ChargeRow } from "@/components/rent/ChargeList";
import { syncRentCharges, deriveChargeStatus } from "@/lib/rent-service";
import { AlertTriangle, CheckCircle2, DollarSign } from "lucide-react";

export default async function TenantRentPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "TENANT") redirect("/login");

  // Scope strictly to this tenant's own active tenancy
  const tenantProfile = await db.tenantProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!tenantProfile) redirect("/login");

  const activeTenancy = await db.tenancy.findFirst({
    where: { tenantId: tenantProfile.id, status: "ACTIVE" },
    include: {
      unit: { include: { property: true } },
    },
  });

  if (!activeTenancy) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Rent</h1>
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No active tenancy. Contact your landlord for access.
          </CardContent>
        </Card>
      </div>
    );
  }

  // Sync charges for this tenancy (idempotent)
  await syncRentCharges(activeTenancy.id);

  const rawCharges = await db.rentCharge.findMany({
    where: { tenancyId: activeTenancy.id },
    include: {
      payments: { orderBy: { paidDate: "asc" } },
    },
    orderBy: { dueDate: "desc" },
  });

  const charges: ChargeRow[] = rawCharges.map((c) => {
    const totalPaid = c.payments.reduce(
      (sum, p) => sum + Number(p.amount),
      0
    );
    return {
      id: c.id,
      label: c.label,
      dueDate: c.dueDate.toISOString(),
      amount: Number(c.amount),
      status: c.status,
      totalPaid,
      balance: Number(c.amount) - totalPaid,
      payments: c.payments.map((p) => ({
        id: p.id,
        amount: Number(p.amount),
        paidDate: p.paidDate.toISOString(),
        method: p.method,
        notes: p.notes,
      })),
    };
  });

  // Summary
  const totalExpected = charges.reduce((s, c) => s + c.amount, 0);
  const totalPaid = charges.reduce((s, c) => s + c.totalPaid, 0);
  const totalOutstanding = totalExpected - totalPaid;
  const overdueCount = charges.filter((c) => c.status === "OVERDUE").length;
  const partialCount = charges.filter((c) => c.status === "PARTIAL").length;
  const paidCount = charges.filter((c) => c.status === "PAID").length;

  // Most recent / current charge
  const currentCharge = charges.find(
    (c) => c.status === "PENDING" || c.status === "OVERDUE" || c.status === "PARTIAL"
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Rent</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {activeTenancy.unit.property.name} · Unit{" "}
          {activeTenancy.unit.unitNumber}
        </p>
      </div>

      {/* Current charge alert */}
      {currentCharge && (
        <Card
          className={
            currentCharge.status === "OVERDUE" || currentCharge.status === "PARTIAL"
              ? "border-destructive/40 bg-destructive/5"
              : "border-blue-200 bg-blue-50/50"
          }
        >
          <CardContent className="flex items-center gap-3 py-4">
            {currentCharge.status === "OVERDUE" ||
            currentCharge.status === "PARTIAL" ? (
              <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
            ) : (
              <DollarSign className="h-5 w-5 text-blue-600 shrink-0" />
            )}
            <div>
              <p className="text-sm font-medium">
                {currentCharge.status === "OVERDUE"
                  ? "Rent overdue"
                  : currentCharge.status === "PARTIAL"
                  ? "Partial payment received"
                  : "Rent due"}
              </p>
              <p className="text-xs text-muted-foreground">
                ${currentCharge.balance.toFixed(2)} remaining ·{" "}
                {currentCharge.label ?? currentCharge.dueDate}
              </p>
            </div>
            <div className="ml-auto">
              <ChargeStatusBadge status={currentCharge.status} />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          {
            label: "Total charged",
            value: `$${totalExpected.toFixed(2)}`,
            sub: `${charges.length} charges`,
          },
          {
            label: "Total paid",
            value: `$${totalPaid.toFixed(2)}`,
            sub: `${paidCount} fully paid`,
          },
          {
            label: "Outstanding",
            value: `$${totalOutstanding.toFixed(2)}`,
            sub: `${overdueCount} overdue, ${partialCount} partial`,
          },
          {
            label: "Rent",
            value: `$${Number(activeTenancy.rentAmount).toFixed(0)}`,
            sub: activeTenancy.rentFrequency.toLowerCase(),
          },
        ].map(({ label, value, sub }) => (
          <Card key={label}>
            <CardHeader className="pb-1 pt-4 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {label}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <p className="text-xl font-bold">{value}</p>
              <p className="text-xs text-muted-foreground">{sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charge list — read-only for tenants */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold">Charge history</h2>
        <ChargeList
          tenancyId={activeTenancy.id}
          charges={charges}
          readOnly={true}
        />
      </div>
    </div>
  );
}
