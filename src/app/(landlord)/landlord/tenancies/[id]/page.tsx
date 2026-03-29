import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TenancyStatusBadge } from "@/components/ui/badge";
import { EndTenancyForm } from "@/components/forms/EndTenancyForm";
import { ChargeList, type ChargeRow } from "@/components/rent/ChargeList";
import { syncRentCharges } from "@/lib/rent-service";
import { ArrowLeft } from "lucide-react";

export default async function TenancyDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  const landlordProfile = await db.landlordProfile.findUnique({
    where: { userId: session!.user.id },
  });
  if (!landlordProfile) redirect("/login");

  const tenancy = await db.tenancy.findFirst({
    where: {
      id: params.id,
      unit: { property: { landlordId: landlordProfile.id } },
    },
    include: {
      unit: { include: { property: true } },
      tenant: { include: { user: { select: { email: true } } } },
    },
  });
  if (!tenancy) notFound();

  // Sync charges for this tenancy (idempotent)
  await syncRentCharges(params.id);

  const rawCharges = await db.rentCharge.findMany({
    where: { tenancyId: params.id },
    include: {
      payments: { orderBy: { paidDate: "asc" } },
    },
    orderBy: { dueDate: "desc" },
  });

  // Serialize and compute totals for the client component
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

  const overdueCharges = charges.filter((c) => c.status === "OVERDUE");
  const partialCharges = charges.filter((c) => c.status === "PARTIAL");
  const totalOutstanding =
    overdueCharges.reduce((s, c) => s + c.balance, 0) +
    partialCharges.reduce((s, c) => s + c.balance, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="icon" asChild className="shrink-0">
            <Link
              href={`/landlord/properties/${tenancy.unit.propertyId}/units/${tenancy.unitId}`}
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold">
                {tenancy.tenant.firstName} {tenancy.tenant.lastName}
              </h1>
              <TenancyStatusBadge status={tenancy.status} />
            </div>
            <p className="text-muted-foreground text-sm">
              {tenancy.unit.property.name} · Unit {tenancy.unit.unitNumber}
            </p>
          </div>
        </div>
      </div>

      {/* Tenancy details */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Tenancy details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Tenant</p>
            <p className="font-medium">
              {tenancy.tenant.firstName} {tenancy.tenant.lastName}
            </p>
            <p className="text-xs text-muted-foreground">
              {tenancy.tenant.user.email}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Property</p>
            <p className="font-medium">{tenancy.unit.property.name}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Unit</p>
            <p className="font-medium">Unit {tenancy.unit.unitNumber}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Rent</p>
            <p className="font-medium">
              ${Number(tenancy.rentAmount).toFixed(0)}{" "}
              <span className="text-muted-foreground text-xs lowercase">
                / {tenancy.rentFrequency.toLowerCase()}
              </span>
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Start date</p>
            <p className="font-medium">
              {tenancy.startDate.toLocaleDateString("en-AU", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">End date</p>
            <p className="font-medium">
              {tenancy.endDate
                ? tenancy.endDate.toLocaleDateString("en-AU", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })
                : "—"}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Quick links */}
      <div className="flex gap-2 flex-wrap">
        <Button variant="outline" size="sm" asChild>
          <Link href={`/landlord/tenants/${tenancy.tenantId}`}>
            View tenant profile
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link
            href={`/landlord/properties/${tenancy.unit.propertyId}/units/${tenancy.unitId}`}
          >
            View unit
          </Link>
        </Button>
      </div>

      {/* ── Rent charges section ────────────────────────────────────────── */}
      <div className="space-y-3">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-base font-semibold">Rent charges</h2>
            <p className="text-xs text-muted-foreground">
              Charges generated from tenancy start date to today.
            </p>
          </div>
          {totalOutstanding > 0 && (
            <div className="text-right shrink-0">
              <p className="text-sm font-semibold text-destructive">
                ${totalOutstanding.toFixed(2)} outstanding
              </p>
              <p className="text-xs text-muted-foreground">
                {overdueCharges.length + partialCharges.length} unpaid{" "}
                {overdueCharges.length + partialCharges.length === 1
                  ? "charge"
                  : "charges"}
              </p>
            </div>
          )}
        </div>
        <ChargeList tenancyId={params.id} charges={charges} />
      </div>

      {/* End tenancy action */}
      {tenancy.status === "ACTIVE" && (
        <div className="space-y-2">
          <h2 className="text-base font-semibold">End this tenancy</h2>
          <p className="text-sm text-muted-foreground">
            The tenancy record will be preserved for history. The unit will
            become vacant.
          </p>
          <EndTenancyForm tenancyId={tenancy.id} />
        </div>
      )}
    </div>
  );
}
