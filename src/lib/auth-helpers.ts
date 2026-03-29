import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

type LandlordAuthResult =
  | { ok: true; landlordProfileId: string; userId: string }
  | { ok: false; response: NextResponse };

type TenantAuthResult =
  | { ok: true; tenantProfileId: string; userId: string }
  | { ok: false; response: NextResponse };

/**
 * Validates that the request comes from an authenticated LANDLORD and
 * returns their profile ID. Use at the top of every landlord API route.
 */
export async function requireLandlordApi(): Promise<LandlordAuthResult> {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "LANDLORD") {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const profile = await db.landlordProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!profile) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Landlord profile not found" }, { status: 404 }),
    };
  }

  return { ok: true, landlordProfileId: profile.id, userId: session.user.id };
}

/**
 * Validates that the request comes from an authenticated TENANT and
 * returns their profile ID. Use at the top of every tenant API route.
 */
export async function requireTenantApi(): Promise<TenantAuthResult> {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "TENANT") {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const profile = await db.tenantProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!profile) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Tenant profile not found" }, { status: 404 }),
    };
  }

  return { ok: true, tenantProfileId: profile.id, userId: session.user.id };
}

/**
 * Verifies a property belongs to the given landlord.
 * Returns the property or null.
 */
export async function assertLandlordOwnsProperty(
  landlordProfileId: string,
  propertyId: string
) {
  return db.property.findFirst({
    where: { id: propertyId, landlordId: landlordProfileId },
  });
}

/**
 * Verifies a unit (and its parent property) belongs to the landlord.
 * Returns the unit with its property or null.
 */
export async function assertLandlordOwnsUnit(
  landlordProfileId: string,
  unitId: string
) {
  return db.unit.findFirst({
    where: { id: unitId, property: { landlordId: landlordProfileId } },
    include: { property: true },
  });
}

/**
 * Verifies a tenancy's unit belongs to the landlord.
 */
export async function assertLandlordOwnsTenancy(
  landlordProfileId: string,
  tenancyId: string
) {
  return db.tenancy.findFirst({
    where: {
      id: tenancyId,
      unit: { property: { landlordId: landlordProfileId } },
    },
    include: {
      unit: { include: { property: true } },
      tenant: { include: { user: true } },
    },
  });
}
