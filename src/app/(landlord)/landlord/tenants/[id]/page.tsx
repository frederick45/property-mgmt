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
import { ArrowLeft, Plus } from "lucide-react";

export default async function TenantDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "LANDLORD") redirect("/login");

  const tenant = await db.tenantProfile.findUnique({
    where: { id: params.id },
    include: {
      user: { select: { email: true, createdAt: true } },
      tenancies: {
        include: {
          unit: { include: { property: true } },
        },
        orderBy: { startDate: "desc" },
      },
    },
  });
  if (!tenant) notFound();

  const activeTenancy = tenant.tenancies.find((t) => t.status === "ACTIVE") ?? null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/landlord/tenants">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-semibold">
              {tenant.firstName} {tenant.lastName}
            </h1>
            <p className="text-muted-foreground text-sm">{tenant.user.email}</p>
          </div>
        </div>
        {!activeTenancy && (
          <Button size="sm" asChild className="shrink-0">
            <Link href={`/landlord/tenancies/new?tenantId=${tenant.id}`}>
              <Plus className="h-3.5 w-3.5 mr-1" />
              Assign tenancy
            </Link>
          </Button>
        )}
      </div>

      {/* Contact details */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Contact details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Email</p>
            <p className="font-medium">{tenant.user.email}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Phone</p>
            <p className="font-medium">{tenant.phone ?? "—"}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Account created</p>
            <p className="font-medium">
              {tenant.user.createdAt.toLocaleDateString("en-AU", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Active tenancy */}
      <div className="space-y-2">
        <h2 className="text-base font-semibold">
          {activeTenancy ? "Active tenancy" : "No active tenancy"}
        </h2>
        {activeTenancy ? (
          <Card>
            <CardContent className="pt-4 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground text-xs">Property</p>
                  <p className="font-medium">
                    {activeTenancy.unit.property.name}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Unit</p>
                  <p className="font-medium">Unit {activeTenancy.unit.unitNumber}</p>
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
          <p className="text-sm text-muted-foreground">
            This tenant has no active tenancy.
          </p>
        )}
      </div>

      {/* Tenancy history */}
      {tenant.tenancies.filter((t) => t.status !== "ACTIVE").length > 0 && (
        <div className="space-y-2">
          <h2 className="text-base font-semibold">Tenancy history</h2>
          {tenant.tenancies
            .filter((t) => t.status !== "ACTIVE")
            .map((t) => (
              <Link key={t.id} href={`/landlord/tenancies/${t.id}`} className="block">
                <Card className="hover:bg-muted/30 transition-colors cursor-pointer">
                  <CardContent className="flex items-center justify-between py-3 px-4 text-sm">
                    <div>
                      <span className="font-medium">{t.unit.property.name}</span>
                      <span className="text-muted-foreground ml-2">
                        Unit {t.unit.unitNumber}
                      </span>
                      <div className="text-xs text-muted-foreground">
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
                      </div>
                    </div>
                    <TenancyStatusBadge status={t.status} />
                  </CardContent>
                </Card>
              </Link>
            ))}
        </div>
      )}
    </div>
  );
}
