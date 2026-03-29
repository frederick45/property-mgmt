import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { requireTenantApi } from "@/lib/auth-helpers";
import { db } from "@/lib/db";

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "maintenance");

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireTenantApi();
  if (!auth.ok) return auth.response;
  const { tenantProfileId } = auth;

  // Confirm the request belongs to this tenant
  const maintenance = await db.maintenanceRequest.findFirst({
    where: { id: params.id, tenantId: tenantProfileId },
    select: { id: true },
  });
  if (!maintenance) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  if (!ALLOWED_MIME.includes(file.type)) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, WebP, and GIF images are accepted" },
      { status: 422 }
    );
  }

  if (file.size > MAX_SIZE_BYTES) {
    return NextResponse.json(
      { error: "File exceeds 5 MB limit" },
      { status: 422 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  // Sanitize extension: alphanumeric only, max 10 chars, fallback to "jpg"
  const rawExt = file.name.split(".").pop() ?? "";
  const ext = rawExt.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10).toLowerCase() || "jpg";
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, safeName), buffer);

  const attachment = await db.maintenanceAttachment.create({
    data: {
      requestId: params.id,
      url: `/uploads/maintenance/${safeName}`,
      filename: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    },
  });

  return NextResponse.json(attachment, { status: 201 });
}
