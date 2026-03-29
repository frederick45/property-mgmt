import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  MaintenanceStatusBadge,
  MaintenancePriorityBadge,
} from "@/components/ui/badge";
import { MaintenanceTimeline } from "@/components/maintenance/MaintenanceTimeline";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Image as ImageIcon } from "lucide-react";

const CATEGORY_LABELS: Record<string, string> = {
  PLUMBING: "Plumbing",
  ELECTRICAL: "Electrical",
  HVAC: "HVAC / Air Conditioning",
  APPLIANCES: "Appliances",
  STRUCTURAL: "Structural",
  PEST_CONTROL: "Pest Control",
  CLEANING: "Cleaning",
  OTHER: "Other",
};

export default async function TenantMaintenanceDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "TENANT") redirect("/login");

  const tenantProfile = await db.tenantProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!tenantProfile) redirect("/login");

  // Scope strictly to this tenant's request — never fetch other tenants' requests
  const request = await db.maintenanceRequest.findFirst({
    where: { id: params.id, tenantId: tenantProfile.id },
    include: {
      unit: {
        include: {
          property: {
            include: {
              landlord: {
                select: {
                  firstName: true,
                  lastName: true,
                  phone: true,
                  user: { select: { email: true } },
                },
              },
            },
          },
        },
      },
      attachments: { orderBy: { createdAt: "asc" } },
      comments: {
        include: { author: { select: { id: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
      statusHistory: {
        include: { changedBy: { select: { id: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
      // internalNotes intentionally excluded
    },
  });

  if (!request) notFound();

  const commentsWithRole = request.comments.map((c) => ({
    ...c,
    createdAt: c.createdAt.toISOString(),
    isLandlord: c.author.role === "LANDLORD",
  }));

  const statusHistory = request.statusHistory.map((s) => ({
    ...s,
    fromStatus: s.fromStatus ?? null,
    createdAt: s.createdAt.toISOString(),
    changedBy: { id: s.changedBy.id, role: s.changedBy.role },
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/tenant/maintenance">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back
          </Link>
        </Button>
      </div>

      {/* Request header */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <CardTitle className="text-base">{request.title}</CardTitle>
              <CardDescription>
                {request.unit.property.name} · Unit {request.unit.unitNumber}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <MaintenancePriorityBadge priority={request.priority} />
              <MaintenanceStatusBadge status={request.status} />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Category</p>
              <p className="font-medium">{CATEGORY_LABELS[request.category] ?? request.category}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Submitted</p>
              <p className="font-medium">
                {request.createdAt.toLocaleDateString("en-AU", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Last updated</p>
              <p className="font-medium">
                {request.updatedAt.toLocaleDateString("en-AU", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs text-muted-foreground mb-1">Description</p>
            <p className="text-sm whitespace-pre-wrap">{request.description}</p>
          </div>

          {/* Attachments */}
          {request.attachments.length > 0 && (
            <div>
              <p className="text-xs text-muted-foreground mb-2">Attachments</p>
              <div className="flex flex-wrap gap-2">
                {request.attachments.map((a) => (
                  <a
                    key={a.id}
                    href={a.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs hover:bg-muted/50 transition-colors"
                  >
                    <ImageIcon className="h-3 w-3 text-muted-foreground" />
                    {a.filename}
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Landlord contact */}
          <div className="border-t pt-3">
            <p className="text-xs text-muted-foreground mb-1">Landlord contact</p>
            <p className="text-sm font-medium">
              {request.unit.property.landlord.firstName}{" "}
              {request.unit.property.landlord.lastName}
            </p>
            <p className="text-xs text-muted-foreground">
              {request.unit.property.landlord.user.email}
            </p>
            {request.unit.property.landlord.phone && (
              <p className="text-xs text-muted-foreground">
                {request.unit.property.landlord.phone}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Timeline + comments */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Activity</CardTitle>
          <CardDescription>Status history and comments</CardDescription>
        </CardHeader>
        <CardContent>
          <MaintenanceTimeline
            requestId={request.id}
            comments={commentsWithRole}
            statusHistory={statusHistory}
            currentUserId={session.user.id}
            isClosed={request.status === "CLOSED"}
            commentEndpoint={`/api/tenant/maintenance/${request.id}/comments`}
          />
        </CardContent>
      </Card>
    </div>
  );
}
