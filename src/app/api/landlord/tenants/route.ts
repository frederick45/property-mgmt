import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { requireLandlordApi } from "@/lib/auth-helpers";
import { tenantCreateSchema } from "@/lib/validations";
import { Role } from "@prisma/client";

export async function GET() {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  // Return all tenants — MVP has a single landlord so all tenants are relevant
  const tenants = await db.tenantProfile.findMany({
    include: {
      user: { select: { email: true, createdAt: true } },
      tenancies: {
        where: { status: "ACTIVE" },
        include: { unit: { include: { property: true } } },
        take: 1,
      },
    },
    orderBy: { lastName: "asc" },
  });

  return NextResponse.json(tenants);
}

export async function POST(req: NextRequest) {
  const auth = await requireLandlordApi();
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = tenantCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const { email, password, firstName, lastName, phone } = parsed.data;

  // Email must be unique
  const existing = await db.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) {
    return NextResponse.json(
      { error: "A user with this email address already exists" },
      { status: 409 }
    );
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const user = await db.user.create({
    data: {
      email: email.toLowerCase(),
      password: hashedPassword,
      role: Role.TENANT,
      tenantProfile: {
        create: { firstName, lastName, phone: phone ?? null },
      },
    },
    include: { tenantProfile: true },
  });

  return NextResponse.json(
    { id: user.tenantProfile!.id, email: user.email, firstName, lastName },
    { status: 201 }
  );
}
