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
  CardDescription,
} from "@/components/ui/card";
import { OccupancyBadge, TenancyStatusBadge } from "@/components/ui/badge";
import { ArrowLeft, Pencil, Plus } from "lucide-react";

export default async function UnitDetailPage({
  params,
}: {
  params: { id: string; unitId: string };
}) {
  const session = await getServerSession(authOptions);
  const landlordProfile = await db.landlordProfile.findUnique({
    where: { userId: session!.user.id },
  });
  if (!landlordProfile) redirect("/login");

  const unit = await db.unit.findFirst({
    where: {
      id: params.unitId,
      propertyId: params.id,
      property: { landlordId: landlordProfile.id },
    },
    include: {
      property: true,
      tenancies: {
        include: {
          tenant: { include: { user: { select: { email: true } } } },
        },
        orderBy: { startDate: "desc" },
      },
    },
  });
  if (!unit) notFound();

  const activeTenancy = unit.tenancies.find((t) => t.status === "ACTIVE") ?? null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="icon" asChild className="shrink-0">
            <Link href={`/landlord/properties/${params.id}`}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold">Unit {unit.unitNumber}</h1>
              <OccupancyBadge occupied={!!activeTenancy} />
            </div>
            <p className="text-muted-foreground text-sm">{unit.property.name}</p>
          </div>
        </div>
        <Button variant="outline" size="sm" asChild className="shrink-0">
          <Link href={`/landlord/properties/${params.id}/units/${unit.id}/edit`}>
            <Pencil className="h-3.5 w-3.5 mr-1" />
            Edit
          </Link>
        </Button>
      </div>

      {/* Unit details */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Unit details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Bedrooms</p>
            <p className="font-medium">{unit.bedrooms ?? "—"}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Bathrooms</p>
            <p className="font-medium">{unit.bathrooms ?? "—"}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Advertised rent</p>
            <p className="font-medium">
              {unit.weeklyRent ? `$${Number(unit.weeklyRent).toFixed(0)}/wk` : "—"}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Tenancy section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Tenancy</h2>
          {!activeTenancy && (
            <Button size="sm" asChild>
              <Link
                href={`/landlord/tenancies/new?unitId=${unit.id}`}
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Start tenancy
              </Link>
            </Button>
          )}
        </div>

        {activeTenancy ? (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">Current tenancy</CardTitle>
                <TenancyStatusBadge status={activeTenancy.status} />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground text-xs">Tenant</p>
                  <p className="font-medium">
                    {activeTenancy.tenant.firstName} {activeTenancy.tenant.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {activeTenancy.tenant.user.email}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Rent</p>
                  <p className="font-medium">
                    ${Number(activeTenancy.rentAmount).toFixed(0)}{" "}
                    <span className="text-muted-foreground text-xs lowercase">
                      / {activeTenancy.rentFrequency.toLowerCase()}
                    </span>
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
              <Button variant="outline" size="sm" asChild>
                <Link href={`/landlord/tenancies/${activeTenancy.id}`}>
                  View tenancy details
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="py-6 text-sm text-muted-foreground text-center">
              This unit has no active tenancy.
            </CardContent>
          </Card>
        )}

        {/* Tenancy history */}
        {unit.tenancies.filter((t) => t.status !== "ACTIVE").length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-muted-foreground">
              Previous tenancies
            </h3>
            {unit.tenancies
              .filter((t) => t.status !== "ACTIVE")
              .map((t) => (
                <Link key={t.id} href={`/landlord/tenancies/${t.id}`} className="block">
                  <Card className="hover:bg-muted/30 transition-colors cursor-pointer">
                    <CardContent className="flex items-center justify-between py-3 px-4 text-sm">
                      <div>
                        <span className="font-medium">
                          {t.tenant.firstName} {t.tenant.lastName}
                        </span>
                        <span className="text-muted-foreground text-xs ml-2">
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
                        </span>
                      </div>
                      <TenancyStatusBadge status={t.status} />
                    </CardContent>
                  </Card>
                </Link>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
