import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { MaintenanceRequestForm } from "@/components/maintenance/MaintenanceRequestForm";
import { Card, CardContent } from "@/components/ui/card";

export default async function NewMaintenanceRequestPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "TENANT") redirect("/login");

  const tenantProfile = await db.tenantProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!tenantProfile) redirect("/login");

  const hasActiveTenancy = await db.tenancy.findFirst({
    where: { tenantId: tenantProfile.id, status: "ACTIVE" },
    select: { id: true },
  });

  if (!hasActiveTenancy) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">New maintenance request</h1>
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            You don&apos;t have an active tenancy. Contact your landlord for access.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">New maintenance request</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Describe the issue and we&apos;ll notify your landlord.
        </p>
      </div>
      <MaintenanceRequestForm />
    </div>
  );
}
