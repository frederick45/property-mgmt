import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { DocumentList, type DocumentRow } from "@/components/documents/DocumentList";

export default async function TenantDocumentsPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "TENANT") redirect("/login");

  const tenantProfile = await db.tenantProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!tenantProfile) redirect("/login");

  const activeTenancy = await db.tenancy.findFirst({
    where: { tenantId: tenantProfile.id, status: "ACTIVE" },
    include: { unit: { include: { property: { select: { id: true } } } } },
  });

  if (!activeTenancy) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Documents</h1>
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            You don&apos;t have an active tenancy. Contact your landlord for access.
          </CardContent>
        </Card>
      </div>
    );
  }

  const tenantPropertyId = activeTenancy.unit.propertyId;
  const tenantUnitId = activeTenancy.unitId;
  const tenantTenancyId = activeTenancy.id;

  // Maintenance request IDs on tenant's unit — include documents linked to those
  const maintenanceRequestIds = await db.maintenanceRequest
    .findMany({
      where: { unitId: tenantUnitId },
      select: { id: true },
    })
    .then((rows) => rows.map((r) => r.id));

  // Strictly: visibility = SHARED AND linked to tenant's context
  // This mirrors the /api/tenant/documents logic exactly for server-render
  const rawDocs = await db.document.findMany({
    where: {
      visibility: "SHARED",
      OR: [
        { propertyId: tenantPropertyId },
        { unitId: tenantUnitId },
        { tenancyId: tenantTenancyId },
        ...(maintenanceRequestIds.length > 0
          ? [{ maintenanceRequestId: { in: maintenanceRequestIds } }]
          : []),
      ],
    },
    select: {
      id: true,
      name: true,
      description: true,
      type: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
      property: { select: { name: true } },
      unit: { select: { unitNumber: true } },
      tenancy: { select: { id: true } },
      maintenanceRequest: { select: { id: true, title: true } },
      // storagePath, uploadedBy, and visibility are NOT selected
    },
    orderBy: { createdAt: "desc" },
  });

  const docs: DocumentRow[] = rawDocs.map((d) => ({
    id: d.id,
    name: d.name,
    description: d.description,
    type: d.type,
    mimeType: d.mimeType,
    sizeBytes: d.sizeBytes,
    createdAt: d.createdAt.toISOString(),
    property: d.property,
    unit: d.unit,
    tenancy: d.tenancy,
    maintenanceRequest: d.maintenanceRequest,
    // visibility intentionally omitted — tenant does not need to see it
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Documents</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Documents shared with you by your landlord.
        </p>
      </div>

      {docs.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No documents have been shared with you yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {docs.length} document{docs.length !== 1 ? "s" : ""} shared with you
          </p>
          <DocumentList documents={docs} showManage={false} />
        </div>
      )}
    </div>
  );
}
