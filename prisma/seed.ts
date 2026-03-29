import {
  PrismaClient,
  Role,
  TenancyStatus,
  RentFrequency,
  ChargeStatus,
  MaintenanceCategory,
  MaintenancePriority,
  MaintenanceStatus,
  DocumentType,
  DocumentVisibility,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database…");

  // ── Landlord ──────────────────────────────────────────────────────────────
  const landlordUser = await prisma.user.upsert({
    where: { email: "landlord@demo.com" },
    update: {},
    create: {
      email: "landlord@demo.com",
      password: await bcrypt.hash("password123", 12),
      role: Role.LANDLORD,
      landlordProfile: {
        create: {
          firstName: "Alex",
          lastName: "Morgan",
          phone: "0400 000 001",
        },
      },
    },
    include: { landlordProfile: true },
  });

  // ── Active tenant ─────────────────────────────────────────────────────────
  const tenantUser = await prisma.user.upsert({
    where: { email: "tenant@demo.com" },
    update: {},
    create: {
      email: "tenant@demo.com",
      password: await bcrypt.hash("password123", 12),
      role: Role.TENANT,
      tenantProfile: {
        create: {
          firstName: "Jordan",
          lastName: "Riley",
          phone: "0400 000 002",
        },
      },
    },
    include: { tenantProfile: true },
  });

  // ── Unassigned tenant (no active tenancy) ─────────────────────────────────
  const unassignedTenantUser = await prisma.user.upsert({
    where: { email: "tenant2@demo.com" },
    update: {},
    create: {
      email: "tenant2@demo.com",
      password: await bcrypt.hash("password123", 12),
      role: Role.TENANT,
      tenantProfile: {
        create: {
          firstName: "Casey",
          lastName: "Park",
          phone: "0400 000 003",
        },
      },
    },
    include: { tenantProfile: true },
  });

  // ── Property 1 ────────────────────────────────────────────────────────────
  const property1 = await prisma.property.upsert({
    where: { id: "seed-property-1" },
    update: {},
    create: {
      id: "seed-property-1",
      landlordId: landlordUser.landlordProfile!.id,
      name: "Riverside Apartments",
      address: "12 River Street",
      city: "Brisbane",
      state: "QLD",
      postcode: "4000",
      country: "AU",
    },
  });

  // Unit 1A — occupied by Jordan Riley (active tenancy)
  const unit1A = await prisma.unit.upsert({
    where: { id: "seed-unit-1" },
    update: {},
    create: {
      id: "seed-unit-1",
      propertyId: property1.id,
      unitNumber: "1A",
      bedrooms: 2,
      bathrooms: 1,
      weeklyRent: 480,
    },
  });

  // Unit 1B — vacant
  await prisma.unit.upsert({
    where: { id: "seed-unit-2" },
    update: {},
    create: {
      id: "seed-unit-2",
      propertyId: property1.id,
      unitNumber: "1B",
      bedrooms: 1,
      bathrooms: 1,
      weeklyRent: 380,
    },
  });

  // Unit 1C — has a past (ENDED) tenancy, now vacant
  const unit1C = await prisma.unit.upsert({
    where: { id: "seed-unit-3" },
    update: {},
    create: {
      id: "seed-unit-3",
      propertyId: property1.id,
      unitNumber: "1C",
      bedrooms: 3,
      bathrooms: 2,
      weeklyRent: 620,
    },
  });

  // ── Property 2 ────────────────────────────────────────────────────────────
  const property2 = await prisma.property.upsert({
    where: { id: "seed-property-2" },
    update: {},
    create: {
      id: "seed-property-2",
      landlordId: landlordUser.landlordProfile!.id,
      name: "Hillcrest House",
      address: "88 Hillcrest Road",
      city: "Toowong",
      state: "QLD",
      postcode: "4066",
      country: "AU",
    },
  });

  await prisma.unit.upsert({
    where: { id: "seed-unit-4" },
    update: {},
    create: {
      id: "seed-unit-4",
      propertyId: property2.id,
      unitNumber: "Main",
      bedrooms: 4,
      bathrooms: 2,
      weeklyRent: 850,
    },
  });

  // ── Active tenancy: Jordan → Unit 1A ─────────────────────────────────────
  await prisma.tenancy.upsert({
    where: { id: "seed-tenancy-1" },
    update: {},
    create: {
      id: "seed-tenancy-1",
      unitId: unit1A.id,
      tenantId: tenantUser.tenantProfile!.id,
      startDate: new Date("2024-01-15"),
      status: TenancyStatus.ACTIVE,
      rentAmount: 480,
      rentFrequency: RentFrequency.WEEKLY,
    },
  });

  // ── Past tenancy: Casey → Unit 1C (now ended) ────────────────────────────
  await prisma.tenancy.upsert({
    where: { id: "seed-tenancy-2" },
    update: {},
    create: {
      id: "seed-tenancy-2",
      unitId: unit1C.id,
      tenantId: unassignedTenantUser.tenantProfile!.id,
      startDate: new Date("2022-06-01"),
      endDate: new Date("2023-12-31"),
      status: TenancyStatus.ENDED,
      rentAmount: 600,
      rentFrequency: RentFrequency.WEEKLY,
    },
  });

  // ── Seed rent charges for Jordan's tenancy (representative states) ────────
  // Note: syncRentCharges will fill in the full history on first page load.
  // These seed records demonstrate PAID, PARTIAL, and OVERDUE states.

  // Helper: UTC midnight for a date string
  const d = (s: string) =>
    new Date(Date.UTC(...(s.split("-").map(Number) as [number, number, number])));

  // Charge 1 — PAID ($480 fully paid)
  const charge1 = await prisma.rentCharge.upsert({
    where: { id: "seed-charge-1" },
    update: {},
    create: {
      id: "seed-charge-1",
      tenancyId: "seed-tenancy-1",
      amount: 480,
      dueDate: d("2024-1-15"),
      label: "Week of 15 Jan 2024",
      status: ChargeStatus.PAID,
    },
  });

  await prisma.paymentRecord.upsert({
    where: { id: "seed-payment-1" },
    update: {},
    create: {
      id: "seed-payment-1",
      tenancyId: "seed-tenancy-1",
      chargeId: charge1.id,
      amount: 480,
      paidDate: d("2024-1-17"),
      method: "BANK_TRANSFER",
      notes: "Ref: JR-001",
    },
  });

  // Charge 2 — PAID ($480 paid in two instalments)
  const charge2 = await prisma.rentCharge.upsert({
    where: { id: "seed-charge-2" },
    update: {},
    create: {
      id: "seed-charge-2",
      tenancyId: "seed-tenancy-1",
      amount: 480,
      dueDate: d("2024-1-22"),
      label: "Week of 22 Jan 2024",
      status: ChargeStatus.PAID,
    },
  });

  await prisma.paymentRecord.upsert({
    where: { id: "seed-payment-2a" },
    update: {},
    create: {
      id: "seed-payment-2a",
      tenancyId: "seed-tenancy-1",
      chargeId: charge2.id,
      amount: 240,
      paidDate: d("2024-1-22"),
      method: "CASH",
    },
  });

  await prisma.paymentRecord.upsert({
    where: { id: "seed-payment-2b" },
    update: {},
    create: {
      id: "seed-payment-2b",
      tenancyId: "seed-tenancy-1",
      chargeId: charge2.id,
      amount: 240,
      paidDate: d("2024-1-25"),
      method: "CASH",
      notes: "Second instalment",
    },
  });

  // Charge 3 — PARTIAL ($240 of $480 paid, past due)
  await prisma.rentCharge.upsert({
    where: { id: "seed-charge-3" },
    update: {},
    create: {
      id: "seed-charge-3",
      tenancyId: "seed-tenancy-1",
      amount: 480,
      dueDate: d("2024-1-29"),
      label: "Week of 29 Jan 2024",
      status: ChargeStatus.PARTIAL,
    },
  });

  await prisma.paymentRecord.upsert({
    where: { id: "seed-payment-3" },
    update: {},
    create: {
      id: "seed-payment-3",
      tenancyId: "seed-tenancy-1",
      chargeId: "seed-charge-3",
      amount: 240,
      paidDate: d("2024-1-30"),
      method: "BANK_TRANSFER",
    },
  });

  // Charge 4 — OVERDUE (no payments)
  await prisma.rentCharge.upsert({
    where: { id: "seed-charge-4" },
    update: {},
    create: {
      id: "seed-charge-4",
      tenancyId: "seed-tenancy-1",
      amount: 480,
      dueDate: d("2024-2-5"),
      label: "Week of 5 Feb 2024",
      status: ChargeStatus.OVERDUE,
    },
  });

  // ── Maintenance requests ──────────────────────────────────────────────────

  // Request 1 — OPEN, plumbing (Jordan submitted)
  const maint1 = await prisma.maintenanceRequest.upsert({
    where: { id: "seed-maint-1" },
    update: {},
    create: {
      id: "seed-maint-1",
      unitId: unit1A.id,
      tenantId: tenantUser.tenantProfile!.id,
      title: "Kitchen tap dripping constantly",
      description:
        "The cold water tap in the kitchen has been dripping continuously for the past week. It's getting worse and the sound at night is quite loud. The tap is under the window above the sink.",
      category: MaintenanceCategory.PLUMBING,
      priority: MaintenancePriority.MEDIUM,
      status: MaintenanceStatus.OPEN,
      statusHistory: {
        create: {
          toStatus: MaintenanceStatus.OPEN,
          changedById: tenantUser.id,
        },
      },
    },
  });

  // Comment on request 1 from landlord
  await prisma.maintenanceComment.upsert({
    where: { id: "seed-maint-comment-1" },
    update: {},
    create: {
      id: "seed-maint-comment-1",
      requestId: maint1.id,
      authorId: landlordUser.id,
      body: "Thanks for letting me know. I'll arrange a plumber to have a look. Can you confirm whether the drip is from the tap itself or possibly from the connection under the sink?",
    },
  });

  // Internal note on request 1 (landlord only)
  await prisma.maintenanceInternalNote.upsert({
    where: { id: "seed-maint-note-1" },
    update: {},
    create: {
      id: "seed-maint-note-1",
      requestId: maint1.id,
      authorId: landlordUser.id,
      body: "Called Bob's Plumbing — they can come Friday 9am. Quote expected around $150. Check if tap washer or full replacement needed.",
    },
  });

  // Request 2 — IN_PROGRESS, electrical (Jordan submitted)
  const maint2 = await prisma.maintenanceRequest.upsert({
    where: { id: "seed-maint-2" },
    update: {},
    create: {
      id: "seed-maint-2",
      unitId: unit1A.id,
      tenantId: tenantUser.tenantProfile!.id,
      title: "Power point sparking in living room",
      description:
        "The double power point near the TV unit on the south wall of the living room has started sparking when I plug things in. I have stopped using it but wanted to report it urgently.",
      category: MaintenanceCategory.ELECTRICAL,
      priority: MaintenancePriority.URGENT,
      status: MaintenanceStatus.IN_PROGRESS,
      statusHistory: {
        create: [
          {
            toStatus: MaintenanceStatus.OPEN,
            changedById: tenantUser.id,
          },
          {
            fromStatus: MaintenanceStatus.OPEN,
            toStatus: MaintenanceStatus.IN_PROGRESS,
            changedById: landlordUser.id,
            note: "Electrician booked for Wednesday morning.",
          },
        ],
      },
    },
  });

  await prisma.maintenanceComment.upsert({
    where: { id: "seed-maint-comment-2" },
    update: {},
    create: {
      id: "seed-maint-comment-2",
      requestId: maint2.id,
      authorId: landlordUser.id,
      body: "This is a priority — please do not use that outlet. I have an electrician coming Wednesday between 8–10am. Will you be home?",
    },
  });

  await prisma.maintenanceComment.upsert({
    where: { id: "seed-maint-comment-3" },
    update: {},
    create: {
      id: "seed-maint-comment-3",
      requestId: maint2.id,
      authorId: tenantUser.id,
      body: "Yes I work from home Wednesdays so that's fine. I won't use it until it's fixed.",
    },
  });

  // Request 3 — RESOLVED, HVAC (Jordan submitted)
  const maint3 = await prisma.maintenanceRequest.upsert({
    where: { id: "seed-maint-3" },
    update: {},
    create: {
      id: "seed-maint-3",
      unitId: unit1A.id,
      tenantId: tenantUser.tenantProfile!.id,
      title: "Air conditioner not cooling",
      description: "The split-system AC in the bedroom is running but blowing warm air. Filters look clean. Started happening last week when temperatures picked up.",
      category: MaintenanceCategory.HVAC,
      priority: MaintenancePriority.HIGH,
      status: MaintenanceStatus.RESOLVED,
      statusHistory: {
        create: [
          {
            toStatus: MaintenanceStatus.OPEN,
            changedById: tenantUser.id,
          },
          {
            fromStatus: MaintenanceStatus.OPEN,
            toStatus: MaintenanceStatus.IN_PROGRESS,
            changedById: landlordUser.id,
            note: "HVAC technician arranged.",
          },
          {
            fromStatus: MaintenanceStatus.IN_PROGRESS,
            toStatus: MaintenanceStatus.RESOLVED,
            changedById: landlordUser.id,
            note: "Gas recharge completed. Unit should be working normally now.",
          },
        ],
      },
    },
  });

  await prisma.maintenanceComment.upsert({
    where: { id: "seed-maint-comment-4" },
    update: {},
    create: {
      id: "seed-maint-comment-4",
      requestId: maint3.id,
      authorId: tenantUser.id,
      body: "Working perfectly now — thank you for sorting it out so quickly!",
    },
  });

  // Notifications for seed maintenance events
  await prisma.notification.upsert({
    where: { id: "seed-notif-maint-1" },
    update: {},
    create: {
      id: "seed-notif-maint-1",
      userId: landlordUser.id,
      type: "MAINTENANCE_NEW",
      title: "New maintenance request",
      body: "Kitchen tap dripping constantly — Riverside Apartments",
      link: `/landlord/maintenance/${maint1.id}`,
    },
  });

  await prisma.notification.upsert({
    where: { id: "seed-notif-maint-2" },
    update: {},
    create: {
      id: "seed-notif-maint-2",
      userId: tenantUser.id,
      type: "MAINTENANCE_STATUS",
      title: "Maintenance request In Progress",
      body: "Power point sparking in living room",
      link: `/tenant/maintenance/${maint2.id}`,
    },
  });

  // ── Documents ─────────────────────────────────────────────────────────────
  // Seed files are placeholder text files in private-uploads/documents/
  // Replace with real PDFs in a production environment.

  // Doc 1 — Lease Agreement for Jordan's tenancy (SHARED)
  await prisma.document.upsert({
    where: { id: "seed-doc-1" },
    update: {},
    create: {
      id: "seed-doc-1",
      uploadedBy: landlordUser.id,
      tenancyId: "seed-tenancy-1",
      unitId: unit1A.id,
      type: DocumentType.LEASE_AGREEMENT,
      name: "Lease Agreement — Unit 1A 2024",
      description: "Signed lease agreement for Jordan Riley, commencing 15 Jan 2024.",
      storagePath: "seed-lease-1.txt",
      mimeType: "text/plain",
      sizeBytes: 70,
      visibility: DocumentVisibility.SHARED,
    },
  });

  // Doc 2 — Inbound inspection report (SHARED)
  await prisma.document.upsert({
    where: { id: "seed-doc-2" },
    update: {},
    create: {
      id: "seed-doc-2",
      uploadedBy: landlordUser.id,
      unitId: unit1A.id,
      propertyId: property1.id,
      type: DocumentType.INSPECTION_REPORT,
      name: "Inbound Inspection — Unit 1A Jan 2024",
      description: "Property condition report completed at tenancy commencement.",
      storagePath: "seed-inspection-1.txt",
      mimeType: "text/plain",
      sizeBytes: 45,
      visibility: DocumentVisibility.SHARED,
    },
  });

  // Doc 3 — Insurance certificate (LANDLORD_ONLY — tenant cannot see)
  await prisma.document.upsert({
    where: { id: "seed-doc-3" },
    update: {},
    create: {
      id: "seed-doc-3",
      uploadedBy: landlordUser.id,
      propertyId: property1.id,
      type: DocumentType.INSURANCE,
      name: "Building Insurance Certificate 2024",
      description: "Annual building and contents insurance policy document.",
      storagePath: "seed-insurance-1.txt",
      mimeType: "text/plain",
      sizeBytes: 68,
      visibility: DocumentVisibility.LANDLORD_ONLY,
    },
  });

  // Notification for the shared lease document
  await prisma.notification.upsert({
    where: { id: "seed-notif-doc-1" },
    update: {},
    create: {
      id: "seed-notif-doc-1",
      userId: tenantUser.id,
      type: "DOCUMENT_SHARED",
      title: "New document shared",
      body: "Lease Agreement — Unit 1A 2024",
      link: "/tenant/documents",
    },
  });

  // ── Message threads ───────────────────────────────────────────────────────
  const thread1 = await prisma.messageThread.upsert({
    where: { id: "seed-thread-1" },
    update: {},
    create: {
      id: "seed-thread-1",
      landlordId: landlordUser.id,
      tenantId: tenantUser.id,
      subject: "Welcome to Riverside Apartments",
      tenancyId: "seed-tenancy-1",
    },
  });

  // Messages in thread 1
  await prisma.message.upsert({
    where: { id: "seed-msg-1" },
    update: {},
    create: {
      id: "seed-msg-1",
      threadId: thread1.id,
      senderId: landlordUser.id,
      body: "Hi Jordan, welcome to Riverside Apartments! Let me know if you need anything to get settled in.",
      readAt: new Date("2024-02-01T10:05:00Z"),
      createdAt: new Date("2024-02-01T10:00:00Z"),
    },
  });

  await prisma.message.upsert({
    where: { id: "seed-msg-2" },
    update: {},
    create: {
      id: "seed-msg-2",
      threadId: thread1.id,
      senderId: tenantUser.id,
      body: "Thanks Alex! Really happy to be here. I do have one question — where are the recycling bins located?",
      readAt: new Date("2024-02-01T11:30:00Z"),
      createdAt: new Date("2024-02-01T11:00:00Z"),
    },
  });

  await prisma.message.upsert({
    where: { id: "seed-msg-3" },
    update: {},
    create: {
      id: "seed-msg-3",
      threadId: thread1.id,
      senderId: landlordUser.id,
      body: "They're in the basement car park, around the corner from the lift. Yellow bins for recycling, red for general waste.",
      readAt: null,
      createdAt: new Date("2024-02-01T12:00:00Z"),
    },
  });

  // Update thread updatedAt to reflect last message
  await prisma.messageThread.update({
    where: { id: thread1.id },
    data: { updatedAt: new Date("2024-02-01T12:00:00Z") },
  });

  // Notification for Jordan's unread message from Alex
  await prisma.notification.upsert({
    where: { id: "seed-notif-msg-1" },
    update: {},
    create: {
      id: "seed-notif-msg-1",
      userId: tenantUser.id,
      type: "MESSAGE_RECEIVED",
      title: "New message from Alex Morgan",
      body: "They're in the basement car park, around the corner from the lift.",
      link: `/tenant/messages/${thread1.id}`,
    },
  });

  console.log("\n✓ Seed complete.");
  console.log("┌─────────────────────────────────────────────┐");
  console.log("│  Landlord   landlord@demo.com / password123 │");
  console.log("│  Tenant     tenant@demo.com   / password123 │");
  console.log("│  Tenant 2   tenant2@demo.com  / password123 │");
  console.log("└─────────────────────────────────────────────┘");
  console.log("\nData: 2 properties, 4 units, 1 active + 1 ended tenancy\n");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
