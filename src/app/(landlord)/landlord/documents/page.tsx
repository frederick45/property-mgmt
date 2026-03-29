import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { DocumentUploadForm } from "@/components/documents/DocumentUploadForm";
import { DocumentList, type DocumentRow } from "@/components/documents/DocumentList";

export default async function LandlordDocumentsPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "LANDLORD") redirect("/login");

  const landlordProfile = await db.landlordProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!landlordProfile) redirect("/login");

  // Fetch all entities for the upload form link dropdowns
  const properties = await db.property.findMany({
    where: { landlordId: landlordProfile.id },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  const units = await db.unit.findMany({
    where: { property: { landlordId: landlordProfile.id } },
    select: { id: true, unitNumber: true, propertyId: true, property: { select: { name: true } } },
    orderBy: [{ property: { name: "asc" } }, { unitNumber: "asc" }],
  });

  const tenancies = await db.tenancy.findMany({
    where: { unit: { property: { landlordId: landlordProfile.id } } },
    select: {
      id: true,
      unitId: true,
      status: true,
      unit: { select: { unitNumber: true, property: { select: { name: true } } } },
      tenant: { select: { firstName: true, lastName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const maintenanceRequests = await db.maintenanceRequest.findMany({
    where: { unit: { property: { landlordId: landlordProfile.id } } },
    select: { id: true, title: true, status: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  // Fetch all documents in portfolio
  const rawDocs = await db.document.findMany({
    where: {
      OR: [
        { property: { landlordId: landlordProfile.id } },
        { unit: { property: { landlordId: landlordProfile.id } } },
        { tenancy: { unit: { property: { landlordId: landlordProfile.id } } } },
        { maintenanceRequest: { unit: { property: { landlordId: landlordProfile.id } } } },
        {
          uploader: { landlordProfile: { id: landlordProfile.id } },
          propertyId: null,
          unitId: null,
          tenancyId: null,
          maintenanceRequestId: null,
        },
      ],
    },
    include: {
      property: { select: { name: true } },
      unit: { select: { unitNumber: true, property: { select: { name: true } } } },
      tenancy: {
        select: {
          id: true,
          unit: { select: { unitNumber: true, property: { select: { name: true } } } },
          tenant: { select: { firstName: true, lastName: true } },
        },
      },
      maintenanceRequest: { select: { id: true, title: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const docs: DocumentRow[] = rawDocs.map((d) => {
    // Build a human-readable context label for the property column
    const propertyContext =
      d.property ??
      (d.unit ? { name: `${d.unit.property.name} · Unit ${d.unit.unitNumber}` } : null) ??
      (d.tenancy
        ? { name: `${d.tenancy.unit.property.name} · Unit ${d.tenancy.unit.unitNumber} — ${d.tenancy.tenant.firstName} ${d.tenancy.tenant.lastName}` }
        : null);

    return {
      id: d.id,
      name: d.name,
      description: d.description,
      type: d.type,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      visibility: d.visibility,
      createdAt: d.createdAt.toISOString(),
      property: propertyContext,
      unit: d.unit ? { unitNumber: d.unit.unitNumber } : null,
      tenancy: d.tenancy ? { id: d.tenancy.id } : null,
      maintenanceRequest: d.maintenanceRequest,
    };
  });

  const sharedCount = rawDocs.filter((d) => d.visibility === "SHARED").length;
  const landlordOnlyCount = rawDocs.filter((d) => d.visibility === "LANDLORD_ONLY").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Documents</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Upload and manage documents across your portfolio.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Total", value: rawDocs.length },
          { label: "Shared with tenants", value: sharedCount },
          { label: "Landlord only", value: landlordOnlyCount },
        ].map(({ label, value }) => (
          <Card key={label}>
            <CardContent className="py-4 px-5">
              <p className="text-2xl font-bold">{value}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Upload form */}
      <DocumentUploadForm
        properties={properties.map((p) => ({ id: p.id, label: p.name }))}
        units={units.map((u) => ({
          id: u.id,
          label: `${u.property.name} · Unit ${u.unitNumber}`,
          propertyId: u.propertyId,
        }))}
        tenancies={tenancies.map((t) => ({
          id: t.id,
          label: `${t.unit.property.name} · Unit ${t.unit.unitNumber} — ${t.tenant.firstName} ${t.tenant.lastName} (${t.status})`,
          unitId: t.unitId,
        }))}
        maintenanceRequests={maintenanceRequests.map((m) => ({
          id: m.id,
          label: `${m.title} (${m.status})`,
        }))}
      />

      {/* Document list */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold">All documents</h2>
        <DocumentList documents={docs} showManage />
      </div>
    </div>
  );
}
