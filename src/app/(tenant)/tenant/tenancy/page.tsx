import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { TenancyStatusBadge, ChargeStatusBadge } from "@/components/ui/badge";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function TenantTenancyPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "TENANT") redirect("/login");

  // Scope strictly to the current user — never expose other tenants' data
  const tenantProfile = await db.tenantProfile.findUnique({
    where: { userId: session.user.id },
    include: {
      // Fetch all tenancies so we can show history, ordered newest first
      tenancies: {
        include: {
          unit: {
            include: {
              property: {
                include: {
                  landlord: {
                    include: {
                      user: { select: { email: true } },
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { startDate: "desc" },
      },
    },
  });

  if (!tenantProfile) redirect("/login");

  const activeTenancy =
    tenantProfile.tenancies.find((t) => t.status === "ACTIVE") ?? null;
  const pastTenancies = tenantProfile.tenancies.filter((t) => t.status !== "ACTIVE");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">My Tenancy</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Details of your current and previous tenancies.
        </p>
      </div>

      {activeTenancy ? (
        <>
          {/* Active tenancy card */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Current tenancy</CardTitle>
                <TenancyStatusBadge status={activeTenancy.status} />
              </div>
              <CardDescription>
                {activeTenancy.unit.property.name} · Unit{" "}
                {activeTenancy.unit.unitNumber}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Property address */}
              <div className="rounded-lg bg-muted/50 p-3 text-sm">
                <p className="font-medium">
                  {activeTenancy.unit.property.address}
                </p>
                <p className="text-muted-foreground">
                  {activeTenancy.unit.property.city}{" "}
                  {activeTenancy.unit.property.state}{" "}
                  {activeTenancy.unit.property.postcode}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground text-xs">Unit</p>
                  <p className="font-medium">
                    Unit {activeTenancy.unit.unitNumber}
                  </p>
                  {activeTenancy.unit.bedrooms != null && (
                    <p className="text-xs text-muted-foreground">
                      {activeTenancy.unit.bedrooms} bed ·{" "}
                      {activeTenancy.unit.bathrooms} bath
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-muted-foreground text-xs">Rent</p>
                  <p className="font-medium">
                    ${Number(activeTenancy.rentAmount).toFixed(0)}
                  </p>
                  <p className="text-xs text-muted-foreground lowercase">
                    per {activeTenancy.rentFrequency.toLowerCase()}
                  </p>
                </div>

                <div>
                  <p className="text-muted-foreground text-xs">Start date</p>
                  <p className="font-medium">
                    {activeTenancy.startDate.toLocaleDateString("en-AU", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>

              {/* Landlord contact */}
              <div className="border-t pt-3">
                <p className="text-xs text-muted-foreground mb-1">
                  Landlord contact
                </p>
                <p className="text-sm font-medium">
                  {activeTenancy.unit.property.landlord.firstName}{" "}
                  {activeTenancy.unit.property.landlord.lastName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {activeTenancy.unit.property.landlord.user.email}
                </p>
                {activeTenancy.unit.property.landlord.phone && (
                  <p className="text-xs text-muted-foreground">
                    {activeTenancy.unit.property.landlord.phone}
                  </p>
                )}
              </div>

              {/* Rent quick link */}
              <div className="border-t pt-3 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Rent status</p>
                  <p className="text-sm text-muted-foreground">
                    View your full charge and payment history
                  </p>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/tenant/rent">View rent</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            You don&apos;t have an active tenancy. Contact your landlord for access.
          </CardContent>
        </Card>
      )}

      {/* Tenancy history — only if more than 0 past tenancies */}
      {pastTenancies.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base font-semibold">Tenancy history</h2>
          {pastTenancies.map((t) => (
            <Card key={t.id}>
              <CardContent className="flex items-center justify-between py-3 px-4 text-sm">
                <div>
                  <p className="font-medium">{t.unit.property.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Unit {t.unit.unitNumber} ·{" "}
                    {t.startDate.toLocaleDateString("en-AU", {
                      month: "short",
                      year: "numeric",
                    })}
                    {" – "}
                    {t.endDate
                      ? t.endDate.toLocaleDateString("en-AU", {
                          month: "short",
                          year: "numeric",
                        })
                      : "—"}
                  </p>
                </div>
                <TenancyStatusBadge status={t.status} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
