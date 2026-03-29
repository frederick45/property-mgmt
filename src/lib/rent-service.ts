import { ChargeStatus, RentFrequency, Prisma } from "@prisma/client";
import { db } from "@/lib/db";

// ─────────────────────────────────────────────────────────────────────────────
// Pure date helpers (UTC-based so they are timezone-safe)
// ─────────────────────────────────────────────────────────────────────────────

/** Strip time component, keeping UTC date. */
export function utcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
}

/** Add one rent period to a UTC-midnight date. */
function addPeriod(date: Date, frequency: RentFrequency): Date {
  switch (frequency) {
    case "WEEKLY":
      return new Date(Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate() + 7
      ));
    case "FORTNIGHTLY":
      return new Date(Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate() + 14
      ));
    case "MONTHLY": {
      // Advance one month, cap day at last day of target month.
      const targetMonth = date.getUTCMonth() + 1;
      const targetYear =
        date.getUTCFullYear() + (targetMonth > 11 ? 1 : 0);
      const clampedMonth = targetMonth % 12;
      const origDay = date.getUTCDate();
      // Last day of target month
      const lastDay = new Date(
        Date.UTC(targetYear, clampedMonth + 1, 0)
      ).getUTCDate();
      return new Date(
        Date.UTC(targetYear, clampedMonth, Math.min(origDay, lastDay))
      );
    }
  }
}

/** Format a period label for a charge due date. */
function periodLabel(date: Date, frequency: RentFrequency): string {
  const formatted = date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  switch (frequency) {
    case "WEEKLY":
      return `Week of ${formatted}`;
    case "FORTNIGHTLY":
      return `Fortnight of ${formatted}`;
    case "MONTHLY":
      return date.toLocaleDateString("en-AU", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Status computation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Derive charge status from payments and due date.
 *
 * Rules:
 *   totalPaid >= chargeAmount          → PAID
 *   0 < totalPaid < chargeAmount       → PARTIAL
 *   totalPaid === 0, dueDate < today   → OVERDUE
 *   totalPaid === 0, dueDate >= today  → PENDING
 */
export function deriveChargeStatus(
  chargeAmount: number,
  totalPaid: number,
  dueDate: Date
): ChargeStatus {
  if (totalPaid >= chargeAmount) return ChargeStatus.PAID;
  if (totalPaid > 0) return ChargeStatus.PARTIAL;

  const today = utcDay(new Date());
  const due = utcDay(dueDate);
  return due < today ? ChargeStatus.OVERDUE : ChargeStatus.PENDING;
}

// ─────────────────────────────────────────────────────────────────────────────
// Charge sync
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Idempotently generates all expected rent charges for a tenancy from
 * startDate up to today (or endDate if earlier), then recomputes statuses.
 *
 * Safe to call on every page load — skips dates that already have a charge.
 */
export async function syncRentCharges(tenancyId: string): Promise<void> {
  const tenancy = await db.tenancy.findUnique({
    where: { id: tenancyId },
    include: {
      rentCharges: { select: { dueDate: true } },
    },
  });
  if (!tenancy) return;

  const today = utcDay(new Date());
  // For ENDED tenancies generate up to endDate; for ACTIVE up to today.
  const ceiling = tenancy.endDate
    ? new Date(Math.min(today.getTime(), utcDay(tenancy.endDate).getTime()))
    : today;

  // Build set of already-existing due dates for O(1) lookup
  const existingKeys = new Set(
    tenancy.rentCharges.map((c) => utcDay(c.dueDate).toISOString())
  );

  const toCreate: Prisma.RentChargeCreateManyInput[] = [];
  let current = utcDay(tenancy.startDate);

  while (current <= ceiling) {
    const key = current.toISOString();
    if (!existingKeys.has(key)) {
      toCreate.push({
        tenancyId,
        amount: tenancy.rentAmount,
        dueDate: current,
        label: periodLabel(current, tenancy.rentFrequency),
        status: ChargeStatus.PENDING,
      });
    }
    current = addPeriod(current, tenancy.rentFrequency);
  }

  if (toCreate.length > 0) {
    await db.rentCharge.createMany({ data: toCreate });
  }

  // Recompute statuses for all charges in this tenancy
  await recomputeAllChargeStatuses(tenancyId);
}

/**
 * Recomputes and persists the status of every charge in a tenancy.
 * Batches updates to only touch rows whose status has actually changed.
 */
export async function recomputeAllChargeStatuses(
  tenancyId: string
): Promise<void> {
  const charges = await db.rentCharge.findMany({
    where: { tenancyId },
    include: {
      payments: { select: { amount: true } },
    },
  });

  await Promise.all(
    charges.map((charge) => {
      const totalPaid = charge.payments.reduce(
        (sum, p) => sum + Number(p.amount),
        0
      );
      const newStatus = deriveChargeStatus(
        Number(charge.amount),
        totalPaid,
        charge.dueDate
      );
      if (newStatus === charge.status) return Promise.resolve();
      return db.rentCharge.update({
        where: { id: charge.id },
        data: { status: newStatus },
      });
    })
  );
}

/**
 * Recomputes the status of a single charge. Call after recording or
 * deleting a payment.
 */
export async function recomputeChargeStatus(chargeId: string): Promise<void> {
  const charge = await db.rentCharge.findUnique({
    where: { id: chargeId },
    include: { payments: { select: { amount: true } } },
  });
  if (!charge) return;

  const totalPaid = charge.payments.reduce(
    (sum, p) => sum + Number(p.amount),
    0
  );
  const newStatus = deriveChargeStatus(
    Number(charge.amount),
    totalPaid,
    charge.dueDate
  );
  if (newStatus !== charge.status) {
    await db.rentCharge.update({
      where: { id: charge.id },
      data: { status: newStatus },
    });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Summary helpers (used by overview pages)
// ─────────────────────────────────────────────────────────────────────────────

export interface TenancyRentSummary {
  tenancyId: string;
  overdueCount: number;
  overdueAmount: number;    // sum of balances on OVERDUE charges
  partialCount: number;
  partialOutstanding: number;
  totalOutstanding: number; // overdueAmount + partialOutstanding
}

/**
 * Returns a rent summary for a single tenancy (from already-synced data).
 */
export async function getTenancyRentSummary(
  tenancyId: string
): Promise<TenancyRentSummary> {
  const charges = await db.rentCharge.findMany({
    where: { tenancyId, status: { in: ["OVERDUE", "PARTIAL"] } },
    include: { payments: { select: { amount: true } } },
  });

  let overdueCount = 0;
  let overdueAmount = 0;
  let partialCount = 0;
  let partialOutstanding = 0;

  for (const charge of charges) {
    const paid = charge.payments.reduce(
      (sum, p) => sum + Number(p.amount),
      0
    );
    const balance = Number(charge.amount) - paid;
    if (charge.status === "OVERDUE") {
      overdueCount++;
      overdueAmount += balance;
    } else {
      partialCount++;
      partialOutstanding += balance;
    }
  }

  return {
    tenancyId,
    overdueCount,
    overdueAmount,
    partialCount,
    partialOutstanding,
    totalOutstanding: overdueAmount + partialOutstanding,
  };
}
