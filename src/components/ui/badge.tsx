import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
  {
    variants: {
      variant: {
        default: "bg-secondary text-secondary-foreground ring-secondary/20",
        active: "bg-green-50 text-green-700 ring-green-600/20",
        ended: "bg-gray-50 text-gray-600 ring-gray-500/20",
        pending: "bg-yellow-50 text-yellow-700 ring-yellow-600/20",
        overdue: "bg-red-50 text-red-700 ring-red-600/20",
        info: "bg-blue-50 text-blue-700 ring-blue-600/20",
        occupied: "bg-purple-50 text-purple-700 ring-purple-600/20",
        vacant: "bg-green-50 text-green-700 ring-green-600/20",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };

// Convenience helpers so callers don't need to map strings to variants
export function TenancyStatusBadge({ status }: { status: string }) {
  const variantMap: Record<string, BadgeProps["variant"]> = {
    ACTIVE: "active",
    ENDED: "ended",
    PENDING: "pending",
  };
  return <Badge variant={variantMap[status] ?? "default"}>{status}</Badge>;
}

export function OccupancyBadge({ occupied }: { occupied: boolean }) {
  return (
    <Badge variant={occupied ? "occupied" : "vacant"}>
      {occupied ? "Occupied" : "Vacant"}
    </Badge>
  );
}

export function ChargeStatusBadge({ status }: { status: string }) {
  const variantMap: Record<string, BadgeProps["variant"]> = {
    PAID: "active",
    PARTIAL: "pending",
    OVERDUE: "overdue",
    PENDING: "info",
  };
  const labelMap: Record<string, string> = {
    PAID: "Paid",
    PARTIAL: "Partial",
    OVERDUE: "Overdue",
    PENDING: "Due",
  };
  return (
    <Badge variant={variantMap[status] ?? "default"}>
      {labelMap[status] ?? status}
    </Badge>
  );
}

export function MaintenanceStatusBadge({ status }: { status: string }) {
  const variantMap: Record<string, BadgeProps["variant"]> = {
    OPEN: "info",
    IN_PROGRESS: "pending",
    RESOLVED: "active",
    CLOSED: "ended",
  };
  const labelMap: Record<string, string> = {
    OPEN: "Open",
    IN_PROGRESS: "In Progress",
    RESOLVED: "Resolved",
    CLOSED: "Closed",
  };
  return (
    <Badge variant={variantMap[status] ?? "default"}>
      {labelMap[status] ?? status}
    </Badge>
  );
}

export function MaintenancePriorityBadge({ priority }: { priority: string }) {
  const variantMap: Record<string, BadgeProps["variant"]> = {
    LOW: "default",
    MEDIUM: "info",
    HIGH: "pending",
    URGENT: "overdue",
  };
  const labelMap: Record<string, string> = {
    LOW: "Low",
    MEDIUM: "Medium",
    HIGH: "High",
    URGENT: "Urgent",
  };
  return (
    <Badge variant={variantMap[priority] ?? "default"}>
      {labelMap[priority] ?? priority}
    </Badge>
  );
}
