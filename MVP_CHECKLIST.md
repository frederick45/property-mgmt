# MVP Readiness Checklist

Property Management MVP — Phase 7

---

## Core Features

### Authentication & Roles
- [x] Credentials-based login (email + bcrypt password)
- [x] Role stored in JWT: `LANDLORD` or `TENANT`
- [x] Middleware blocks cross-role route access
- [x] Layout server components double-check role before rendering
- [x] API helpers (`requireLandlordApi`, `requireTenantApi`) enforce role on every API route

### Landlord Dashboard
- [x] Portfolio stat cards: properties, occupancy %, active tenants, open maintenance
- [x] Overdue rent alert with outstanding total
- [x] Unread message alert
- [x] Recent open/in-progress maintenance list (live data)
- [x] Recent message threads (live data)
- [x] Getting-started onboarding for new users with no properties
- [x] Quick-action links

### Tenant Dashboard
- [x] Tenancy summary: property name, unit, rent amount, start date, open maintenance count
- [x] Overdue rent alert
- [x] Unread message alert
- [x] Current rent charge status with outstanding balance
- [x] Recent message threads (live data)
- [x] Recent shared documents section
- [x] Empty state when no active tenancy

### Property & Unit Management
- [x] Landlord can create, edit, delete properties
- [x] Landlord can create, edit, delete units per property
- [x] Unit occupancy derived from active tenancy (no redundant field)
- [x] Occupancy badge on unit detail

### Tenant & Tenancy Management
- [x] Landlord creates tenant accounts (hashed password)
- [x] Landlord creates tenancies: links tenant to unit with rent amount + frequency
- [x] Business rule enforced: 1 active tenancy per unit
- [x] Business rule enforced: 1 active tenancy per tenant
- [x] Landlord can end a tenancy with an end date (status → ENDED, history preserved)
- [x] Tenant can view their own tenancy detail (read-only)

### Rent Tracking
- [x] Automatic charge generation on tenancy create and on-demand sync
- [x] Support for weekly, fortnightly, monthly frequencies
- [x] Charge statuses: PENDING → PAID / PARTIAL / OVERDUE (auto-derived)
- [x] Landlord records manual payments against charges
- [x] Portfolio-wide rent overview page with per-tenancy breakdown
- [x] Tenant rent history page (read-only, own tenancy only)

### Maintenance Requests
- [x] Tenant submits requests with title, description, category, priority
- [x] Tenant can attach images (up to 5 MB, stored in `public/uploads/maintenance/`)
- [x] Tenant adds comments; receives status-change notifications
- [x] Landlord views all requests across portfolio with filters
- [x] Landlord updates status with optional note (creates status history)
- [x] Landlord adds internal notes (never visible to tenant)
- [x] Authorization: tenant detail route excludes `internalNotes`

### Documents
- [x] Landlord uploads files up to 20 MB (PDF, Word, images, text)
- [x] Files stored in `private-uploads/documents/` (outside `public/`)
- [x] Secure download endpoint streams file after auth check
- [x] Visibility: `SHARED` or `LANDLORD_ONLY`
- [x] Tenant document page hard-codes `visibility: SHARED` filter
- [x] Tenant cannot download LANDLORD_ONLY documents (403)
- [x] Notifications created when landlord shares a new document

### Messaging
- [x] Thread-based messaging between landlord and tenant
- [x] Thread context: tenancy or maintenance request
- [x] Unread indicators on nav badges and thread list
- [x] Read receipts set when thread view is loaded
- [x] Landlord can start thread with any tenant in their portfolio
- [x] Tenant can start thread only with their active tenancy's landlord
- [x] Cross-thread access blocked (must be participant)
- [x] Notification created on each new message

### Notifications
- [x] In-app notifications (no email in MVP)
- [x] Notification types: maintenance submitted, status changed, comment added, document shared, message received
- [x] Mark individual or all notifications as read
- [x] Unread count badge in nav

---

## Authorization Boundaries (Critical)

- [x] Internal maintenance notes never returned to tenant API routes
- [x] LANDLORD_ONLY documents never returned to tenant API routes
- [x] Tenant maintenance queries scoped by `tenantId`
- [x] Tenant document queries scoped to own tenancy/unit/property with SHARED visibility
- [x] Landlord property/unit/tenancy queries scoped by `landlordId`
- [x] Landlord document queries verify entity belongs to own portfolio
- [x] Message thread access verified per-request (not just session role)

---

## Technical Quality

- [x] Next.js 14 App Router with TypeScript
- [x] Prisma ORM with PostgreSQL
- [x] All mutation inputs validated with Zod (central `validations.ts`)
- [x] Message API schemas centralized (`messageReplySchema`, `messageThreadCreateSchema`)
- [x] Key API routes return consistent `{ error, issues }` shape on 4xx
- [x] Messages API routes wrapped in try/catch with 500 fallback
- [x] Consistent `requireLandlordApi()` / `requireTenantApi()` pattern across all API routes
- [x] Mobile-responsive layouts (2-column mobile, 4-column desktop stat cards)
- [x] Fixed sidebar on desktop, hamburger drawer on mobile
- [x] Unread nav badges on both roles

---

## Known Limitations (Acceptable for MVP)

| Item | Status | Notes |
|------|--------|-------|
| Online rent payments | Out of scope | Manual tracking only |
| Email notifications | Out of scope | In-app only |
| Co-tenants | Out of scope | One tenant per tenancy |
| Multi-landlord tenant scoping | Partial | Tenants page shows all users; acceptable for single-landlord MVP. Requires `createdBy` schema migration to fix |
| File storage | Local filesystem | `private-uploads/` and `public/uploads/`. Production should use S3/GCS |
| Image uploads on maintenance | `public/uploads/` | Not access-controlled by application. Production should move to private storage |
| Password reset | Not implemented | Would require email; out of MVP scope |
| Audit log | Partial | Maintenance has `MaintenanceStatusHistory`; no general audit trail |
| Test suite | Manual only | No automated tests (Playwright/Jest). Add before production |
| Rate limiting | Not implemented | Add on auth and upload endpoints before production |
| Error boundary components | Not implemented | React error boundaries for client component failures |

---

## Pre-Production Checklist (Before Going Live)

- [ ] Move `private-uploads/` to cloud object storage (S3/GCS) with signed URLs
- [ ] Move maintenance attachments from `public/uploads/` to private storage
- [ ] Add `NEXTAUTH_SECRET` to production environment (strong random value)
- [ ] Add `DATABASE_URL` for production PostgreSQL instance
- [ ] Set `NEXTAUTH_URL` to production domain
- [ ] Enable HTTPS (handled by hosting platform)
- [ ] Add rate limiting to `/api/auth/`, upload endpoints
- [ ] Add Playwright or Cypress E2E test suite covering Sections 1–6 of TESTING.md
- [ ] Add React error boundaries to client components
- [ ] Review CORS policy
- [ ] Security headers: CSP, X-Frame-Options, Referrer-Policy
- [ ] Password reset flow (requires email provider)
- [ ] Backup strategy for database and uploaded files
