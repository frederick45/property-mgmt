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
import { OccupancyBadge } from "@/components/ui/badge";
import { ArrowLeft, Pencil, Plus, ChevronRight } from "lucide-react";

export default async function PropertyDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  const landlordProfile = await db.landlordProfile.findUnique({
    where: { userId: session!.user.id },
  });
  if (!landlordProfile) redirect("/login");

  const property = await db.property.findFirst({
    where: { id: params.id, landlordId: landlordProfile.id },
    include: {
      units: {
        include: {
          tenancies: {
            where: { status: "ACTIVE" },
            include: {
              tenant: { include: { user: { select: { email: true } } } },
            },
            take: 1,
          },
        },
        orderBy: { unitNumber: "asc" },
      },
    },
  });

  if (!property) notFound();

  const occupiedCount = property.units.filter((u) => u.tenancies.length > 0).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="icon" asChild className="shrink-0">
            <Link href="/landlord/properties">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold truncate">{property.name}</h1>
            <p className="text-muted-foreground text-sm">
              {property.address}, {property.city} {property.state} {property.postcode}
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" asChild className="shrink-0">
          <Link href={`/landlord/properties/${property.id}/edit`}>
            <Pencil className="h-3.5 w-3.5 mr-1" />
            Edit
          </Link>
        </Button>
      </div>

      {/* Stats row */}
      <div className="flex gap-6 text-sm">
        <div>
          <span className="text-muted-foreground">Units </span>
          <span className="font-medium">{property.units.length}</span>
        </div>
        <div>
          <span className="text-muted-foreground">Occupied </span>
          <span className="font-medium">{occupiedCount}</span>
        </div>
        <div>
          <span className="text-muted-foreground">Vacant </span>
          <span className="font-medium">{property.units.length - occupiedCount}</span>
        </div>
      </div>

      {/* Units section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Units</h2>
          <Button size="sm" asChild>
            <Link href={`/landlord/properties/${property.id}/units/new`}>
              <Plus className="h-3.5 w-3.5 mr-1" />
              Add unit
            </Link>
          </Button>
        </div>

        {property.units.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No units yet.{" "}
              <Link
                href={`/landlord/properties/${property.id}/units/new`}
                className="underline underline-offset-2"
              >
                Add the first unit
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {property.units.map((unit) => {
              const activeTenancy = unit.tenancies[0] ?? null;
              return (
                <Link
                  key={unit.id}
                  href={`/landlord/properties/${property.id}/units/${unit.id}`}
                  className="block"
                >
                  <Card className="hover:bg-muted/30 transition-colors cursor-pointer">
                    <CardHeader className="flex flex-row items-center justify-between py-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <CardTitle className="text-sm">
                            Unit {unit.unitNumber}
                          </CardTitle>
                          <OccupancyBadge occupied={!!activeTenancy} />
                        </div>
                        <CardDescription className="text-xs">
                          {[
                            unit.bedrooms != null ? `${unit.bedrooms} bed` : null,
                            unit.bathrooms != null ? `${unit.bathrooms} bath` : null,
                            unit.weeklyRent != null
                              ? `$${Number(unit.weeklyRent).toFixed(0)}/wk`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "No details recorded"}
                        </CardDescription>
                        {activeTenancy && (
                          <p className="text-xs text-muted-foreground">
                            {activeTenancy.tenant.firstName}{" "}
                            {activeTenancy.tenant.lastName}
                          </p>
                        )}
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                    </CardHeader>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
