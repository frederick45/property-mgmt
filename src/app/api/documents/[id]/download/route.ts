/**
 * GET /api/documents/[id]/download
 *
 * Secure file download endpoint. Authorization rules:
 *
 *   LANDLORD: may download any document whose linked property/unit/tenancy/request
 *             belongs to their portfolio.
 *
 *   TENANT:   may only download SHARED documents whose linked entity is part of
 *             their current active tenancy (property, unit, or tenancy itself).
 *             LANDLORD_ONLY documents are always rejected with 403.
 *
 * Files are stored in private-uploads/ (outside public/) so this route is the
 * only way to retrieve them — URL guessing is not possible.
 */

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createReadStream, existsSync } from "fs";
import { stat } from "fs/promises";
import path from "path";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

const PRIVATE_UPLOADS = path.join(process.cwd(), "private-uploads", "documents");

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const doc = await db.document.findUnique({
    where: { id: params.id },
    include: {
      property: { select: { landlordId: true } },
      unit: { include: { property: { select: { landlordId: true } } } },
      tenancy: { include: { unit: { include: { property: { select: { landlordId: true } } } } } },
      maintenanceRequest: { include: { unit: { include: { property: { select: { landlordId: true } } } } } },
    },
  });

  if (!doc) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // ── Determine owning landlordProfileId from whichever link is set ──────────
  const landlordId =
    doc.property?.landlordId ??
    doc.unit?.property.landlordId ??
    doc.tenancy?.unit.property.landlordId ??
    doc.maintenanceRequest?.unit.property.landlordId ??
    null;

  if (session.user.role === "LANDLORD") {
    // Landlord must own the portfolio the document belongs to
    const profile = await db.landlordProfile.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });
    if (!profile || profile.id !== landlordId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else {
    // TENANT path
    // 1. Document must be SHARED
    if (doc.visibility === "LANDLORD_ONLY") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // 2. Document must be linked to something in the tenant's active tenancy
    const tenantProfile = await db.tenantProfile.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });
    if (!tenantProfile) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const activeTenancy = await db.tenancy.findFirst({
      where: { tenantId: tenantProfile.id, status: "ACTIVE" },
      include: { unit: { include: { property: true } } },
    });

    if (!activeTenancy) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const tenantPropertyId = activeTenancy.unit.propertyId;
    const tenantUnitId = activeTenancy.unitId;
    const tenantTenancyId = activeTenancy.id;

    const isLinkedToTenant =
      (doc.propertyId && doc.propertyId === tenantPropertyId) ||
      (doc.unitId && doc.unitId === tenantUnitId) ||
      (doc.tenancyId && doc.tenancyId === tenantTenancyId) ||
      // Maintenance request on tenant's own unit
      (doc.maintenanceRequest && doc.maintenanceRequest.unit.id === tenantUnitId);

    if (!isLinkedToTenant) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  // ── Stream the file ─────────────────────────────────────────────────────────
  const filePath = path.join(PRIVATE_UPLOADS, doc.storagePath);

  if (!existsSync(filePath)) {
    return NextResponse.json({ error: "File not found on server" }, { status: 404 });
  }

  const fileStat = await stat(filePath);
  const mimeType = doc.mimeType ?? "application/octet-stream";

  // Use ReadableStream to stream the file without loading it fully into memory
  const nodeStream = createReadStream(filePath);
  const webStream = new ReadableStream({
    start(controller) {
      nodeStream.on("data", (chunk) => controller.enqueue(chunk));
      nodeStream.on("end", () => controller.close());
      nodeStream.on("error", (err) => controller.error(err));
    },
  });

  const safeFilename = encodeURIComponent(doc.name);

  // Serve images and PDFs inline (browser can render them); force download for all other types
  const INLINE_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"]);
  const disposition = INLINE_MIME.has(mimeType) ? "inline" : "attachment";

  return new Response(webStream, {
    headers: {
      "Content-Type": mimeType,
      "Content-Length": fileStat.size.toString(),
      "Content-Disposition": `${disposition}; filename="${safeFilename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
