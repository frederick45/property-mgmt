import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { TenancyForm } from "@/components/forms/TenancyForm";
import { ArrowLeft } from "lucide-react";

export default async function NewTenancyPage({
  searchParams,
}: {
  searchParams: { unitId?: string; tenantId?: string };
}) {
  const session = await getServerSession(authOptions);
  const landlordProfile = await db.landlordProfile.findUnique({
    where: { userId: session!.user.id },
  });
  if (!landlordProfile) redirect("/login");

  // Fetch all vacant units belonging to this landlord
  const vacantUnits = await db.unit.findMany({
    where: {
      property: { landlordId: landlordProfile.id },
      tenancies: { none: { status: "ACTIVE" } },
    },
    include: { property: true },
    orderBy: [{ property: { name: "asc" } }, { unitNumber: "asc" }],
  });

  // Fetch all tenants without an active tenancy
  const availableTenants = await db.tenantProfile.findMany({
    where: { tenancies: { none: { status: "ACTIVE" } } },
    include: { user: { select: { email: true } } },
    orderBy: { lastName: "asc" },
  });

  const availableUnits = vacantUnits.map((u) => ({
    id: u.id,
    unitNumber: u.unitNumber,
    propertyName: u.property.name,
  }));

  const tenantOptions = availableTenants.map((t) => ({
    id: t.id,
    firstName: t.firstName,
    lastName: t.lastName,
    email: t.user.email,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/landlord/properties">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold">Start tenancy</h1>
          <p className="text-muted-foreground text-sm">
            Link a tenant to a vacant unit.
          </p>
        </div>
      </div>
      <TenancyForm
        availableUnits={availableUnits}
        availableTenants={tenantOptions}
        prefillUnitId={searchParams.unitId}
        prefillTenantId={searchParams.tenantId}
      />
    </div>
  );
}
