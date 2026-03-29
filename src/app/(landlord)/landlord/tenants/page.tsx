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
import { TenancyStatusBadge } from "@/components/ui/badge";
import { Users, Plus, ChevronRight } from "lucide-react";

export default async function TenantsPage() {
  const session = await getServerSession(authOptions);
  // Verify caller is a landlord (layout also checks, this is belt-and-suspenders)
  if (session?.user.role !== "LANDLORD") redirect("/login");

  const tenants = await db.tenantProfile.findMany({
    include: {
      user: { select: { email: true } },
      tenancies: {
        where: { status: "ACTIVE" },
        include: { unit: { include: { property: true } } },
        take: 1,
      },
    },
    orderBy: { lastName: "asc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Tenants</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {tenants.length} tenant {tenants.length === 1 ? "account" : "accounts"}
          </p>
        </div>
        <Button asChild>
          <Link href="/landlord/tenants/new">
            <Plus className="h-4 w-4 mr-1" />
            Add tenant
          </Link>
        </Button>
      </div>

      {tenants.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 gap-3">
            <Users className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No tenant accounts yet.</p>
            <Button asChild size="sm">
              <Link href="/landlord/tenants/new">Create first tenant</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {tenants.map((tenant) => {
            const activeTenancy = tenant.tenancies[0] ?? null;
            return (
              <Link
                key={tenant.id}
                href={`/landlord/tenants/${tenant.id}`}
                className="block"
              >
                <Card className="hover:bg-muted/30 transition-colors cursor-pointer">
                  <CardHeader className="flex flex-row items-center justify-between py-3">
                    <div className="space-y-0.5 min-w-0">
                      <CardTitle className="text-sm">
                        {tenant.firstName} {tenant.lastName}
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {tenant.user.email}
                      </CardDescription>
                      {activeTenancy ? (
                        <p className="text-xs text-muted-foreground">
                          {activeTenancy.unit.property.name} · Unit{" "}
                          {activeTenancy.unit.unitNumber}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">No active tenancy</p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-4">
                      {activeTenancy ? (
                        <TenancyStatusBadge status="ACTIVE" />
                      ) : (
                        <span className="text-xs text-muted-foreground">Unassigned</span>
                      )}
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
