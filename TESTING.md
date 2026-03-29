# Integration & Authorization Test Plan

Property Management MVP — Phase 7

---

## 1. Authentication & Session

| # | Test | Expected |
|---|------|----------|
| 1.1 | Visit `/landlord/dashboard` unauthenticated | Redirect to `/login` |
| 1.2 | Visit `/tenant/dashboard` unauthenticated | Redirect to `/login` |
| 1.3 | Log in as LANDLORD, visit `/tenant/dashboard` | Redirect to `/landlord/dashboard` |
| 1.4 | Log in as TENANT, visit `/landlord/dashboard` | Redirect to `/tenant/dashboard` |
| 1.5 | Log in as TENANT, call `POST /api/landlord/properties` | 401 Unauthorized |
| 1.6 | Log in as LANDLORD, call `POST /api/tenant/maintenance` | 401 Unauthorized |
| 1.7 | Log in, sign out, revisit dashboard | Redirect to `/login` |

**Seed accounts:**
- `landlord@demo.com` / `password123` → LANDLORD
- `tenant@demo.com` / `password123` → TENANT (active tenancy)
- `tenant2@demo.com` / `password123` → TENANT (no active tenancy)

---

## 2. Landlord — Portfolio Ownership

These verify the landlord cannot access or modify data outside their portfolio.
In the MVP there is one landlord, but these checks guard against future multi-landlord scenarios.

| # | Test | Expected |
|---|------|----------|
| 2.1 | `PATCH /api/landlord/properties/:id` where `:id` belongs to another landlord | 404 Not Found |
| 2.2 | `DELETE /api/landlord/properties/:id` where `:id` belongs to another landlord | 404 Not Found |
| 2.3 | `PATCH /api/landlord/tenancies/:id` where tenancy is not in own portfolio | 404 Not Found |
| 2.4 | `POST /api/landlord/tenancies/:id/charges` for tenancy not in own portfolio | 404 Not Found |
| 2.5 | `GET /api/landlord/maintenance/:id` where request belongs to another landlord | 404 Not Found |
| 2.6 | `POST /api/landlord/maintenance/:id/notes` for foreign request | 404 Not Found |
| 2.7 | `GET /api/landlord/documents/:id` where document is not in own portfolio | 403 Forbidden |

---

## 3. Tenant — Data Scoping

Tenants must only ever see data connected to their own active tenancy.

| # | Test | Expected |
|---|------|----------|
| 3.1 | `GET /api/tenant/maintenance` as tenant2 (no tenancy) | Returns empty array, not other tenants' requests |
| 3.2 | `GET /api/tenant/maintenance/:id` using ID of another tenant's request | 404 Not Found |
| 3.3 | `POST /api/tenant/maintenance/:id/comments` on another tenant's request | 404 Not Found |
| 3.4 | `GET /api/tenant/documents` | Only returns docs with `visibility: SHARED` linked to own tenancy/unit/property |
| 3.5 | `GET /api/tenant/tenancy-context` | Returns own active tenancy only |
| 3.6 | Tenant dashboard page shows only own tenancy data | Confirmed by UI |
| 3.7 | Tenant rent page shows only own charges | Confirmed by UI |

---

## 4. Internal Notes — Never Visible to Tenants

| # | Test | Expected |
|---|------|----------|
| 4.1 | `GET /api/tenant/maintenance/:id` on a request that has internal notes | Response does NOT include `internalNotes` field |
| 4.2 | Tenant maintenance detail page source | No internal notes content rendered |
| 4.3 | `POST /api/tenant/maintenance/:id/notes` (if tenant attempts) | 404 or 401 (route does not exist for tenants) |
| 4.4 | `POST /api/landlord/maintenance/:id/notes` as TENANT | 401 Unauthorized |

---

## 5. Documents — Visibility Control

| # | Test | Expected |
|---|------|----------|
| 5.1 | Landlord uploads `LANDLORD_ONLY` document | Document does NOT appear in tenant documents page |
| 5.2 | Landlord uploads `SHARED` document linked to tenant's tenancy | Document appears in tenant documents page |
| 5.3 | Tenant tries to `GET /api/documents/:id/download` for a LANDLORD_ONLY doc | 403 Forbidden |
| 5.4 | Tenant accesses download URL directly (guessing file path) | File is in `private-uploads/` — not served by Next.js static |
| 5.5 | Landlord changes visibility from SHARED → LANDLORD_ONLY | Document disappears from tenant view immediately |

---

## 6. Messaging — Thread Authorization

| # | Test | Expected |
|---|------|----------|
| 6.1 | Tenant creates thread with a landlord they don't have an active tenancy with | 403 Forbidden |
| 6.2 | Landlord creates thread with a tenant not in their portfolio | 403 Forbidden |
| 6.3 | User attempts to send message on a thread they're not part of | 404 Not Found |
| 6.4 | `GET /api/messages/threads` — each user only sees their own threads | Verified by filtering in the query |
| 6.5 | `GET /api/messages/threads/:id` — user not in thread | 404 Not Found |

---

## 7. Rent & Charges

| # | Test | Expected |
|---|------|----------|
| 7.1 | Record payment > outstanding balance | API allows it (over-payment is valid), status recalculated |
| 7.2 | Sync charges for ENDED tenancy | No new charges generated |
| 7.3 | Tenant creates tenancy when one already ACTIVE | 409 Conflict |
| 7.4 | Landlord assigns same unit to two ACTIVE tenancies | 409 Conflict |

---

## 8. Dashboard Summaries

| # | Test | Expected |
|---|------|----------|
| 8.1 | Landlord dashboard — new account with no properties | Shows "Get started" onboarding steps |
| 8.2 | Landlord dashboard — has properties and active tenancies | Shows occupancy %, stat cards, recent maintenance, recent messages |
| 8.3 | Landlord dashboard — overdue rent exists | Red alert card with overdue count and total outstanding |
| 8.4 | Landlord dashboard — unread messages > 0 | Blue alert card with unread count |
| 8.5 | Tenant dashboard — no active tenancy | Shows "No active tenancy" empty state |
| 8.6 | Tenant dashboard — has active tenancy, rent up to date | No overdue alert; green "All charges up to date" |
| 8.7 | Tenant dashboard — has unread messages | Blue alert card visible |
| 8.8 | Tenant dashboard — has shared documents | Recent documents section visible |

---

## 9. Validation — API Input

| # | Test | Expected |
|---|------|----------|
| 9.1 | `POST /api/landlord/properties` with missing `name` | 422 with field errors |
| 9.2 | `POST /api/landlord/tenants` with invalid email | 422 with field errors |
| 9.3 | `POST /api/landlord/tenants` with duplicate email | 409 Conflict |
| 9.4 | `POST /api/tenant/maintenance` with `title` < 3 chars | 422 with field errors |
| 9.5 | `POST /api/messages/threads` without `otherUserId` | 422 with field errors |
| 9.6 | `POST /api/messages/threads/:id/messages` with empty body | 422 with field errors |
| 9.7 | `POST /api/landlord/documents` upload > 20 MB | 413 error |
| 9.8 | `POST /api/tenant/maintenance/:id/attachments` upload non-image | 415 error |

---

## 10. Responsive UI

Manual checks across viewport widths (375px mobile, 768px tablet, 1280px desktop):

| # | Screen | Check |
|---|--------|-------|
| 10.1 | Dashboard | Stat cards in 2-column grid on mobile, 4-column on desktop |
| 10.2 | Mobile nav | Hamburger opens drawer; links close drawer on tap |
| 10.3 | Properties list | Address truncates, does not overflow |
| 10.4 | Maintenance detail | Timeline readable; sidebar collapses to stacked layout |
| 10.5 | Messages thread view | Message bubbles readable; input sticks to bottom |
| 10.6 | Document list | Name truncates, action buttons remain accessible |
| 10.7 | Forms | Inputs full-width on mobile; submit button reachable |

---

## Test Execution Order (Recommended)

1. Seed database (`npm run db:seed`)
2. Run auth checks (Section 1)
3. Run landlord ownership checks (Section 2) — use two separate landlord sessions if possible
4. Run tenant scoping checks (Section 3 & 4)
5. Run document visibility checks (Section 5)
6. Run messaging checks (Section 6)
7. Run rent checks (Section 7)
8. Run dashboard summary checks (Section 8)
9. Run validation checks (Section 9)
10. Manual responsive check (Section 10)
