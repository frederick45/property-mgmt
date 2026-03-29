import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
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
import { Building2, Plus, ChevronRight } from "lucide-react";

export default async function PropertiesPage() {
  const session = await getServerSession(authOptions);
  const landlordProfile = await db.landlordProfile.findUnique({
    where: { userId: session!.user.id },
  });
  if (!landlordProfile) redirect("/login");

  const properties = await db.property.findMany({
    where: { landlordId: landlordProfile.id },
    include: {
      units: {
        include: {
          tenancies: {
            where: { status: "ACTIVE" },
            select: { id: true },
            take: 1,
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Properties</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {properties.length}{" "}
            {properties.length === 1 ? "property" : "properties"} in your portfolio
          </p>
        </div>
        <Button asChild>
          <Link href="/landlord/properties/new">
            <Plus className="h-4 w-4 mr-1" />
            Add property
          </Link>
        </Button>
      </div>

      {properties.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 gap-3">
            <Building2 className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No properties yet.</p>
            <Button asChild size="sm">
              <Link href="/landlord/properties/new">Add your first property</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {properties.map((property) => {
            const totalUnits = property.units.length;
            const occupiedUnits = property.units.filter(
              (u) => u.tenancies.length > 0
            ).length;

            return (
              <Link
                key={property.id}
                href={`/landlord/properties/${property.id}`}
                className="block"
              >
                <Card className="hover:bg-muted/30 transition-colors cursor-pointer">
                  <CardHeader className="flex flex-row items-center justify-between py-4">
                    <div className="space-y-1 min-w-0">
                      <CardTitle className="text-base">{property.name}</CardTitle>
                      <CardDescription className="text-xs truncate">
                        {property.address}, {property.city} {property.state}{" "}
                        {property.postcode}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-4 shrink-0 ml-4">
                      <div className="hidden sm:flex flex-col items-end gap-1">
                        <span className="text-sm font-medium">
                          {totalUnits} {totalUnits === 1 ? "unit" : "units"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {occupiedUnits} occupied
                        </span>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
