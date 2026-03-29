"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChargeStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PaymentForm } from "@/components/forms/PaymentForm";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";

export interface PaymentRow {
  id: string;
  amount: number;
  paidDate: string;
  method: string | null;
  notes: string | null;
}

export interface ChargeRow {
  id: string;
  label: string | null;
  dueDate: string;
  amount: number;
  status: string;
  totalPaid: number;
  balance: number;
  payments: PaymentRow[];
}

interface ChargeListProps {
  tenancyId: string;
  charges: ChargeRow[];
  /** Tenant-facing view: hide payment recording and deletion */
  readOnly?: boolean;
}

const METHOD_LABELS: Record<string, string> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  DIRECT_DEBIT: "Direct debit",
  OTHER: "Other",
};

function fmt(date: string) {
  return new Date(date).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function ChargeList({
  tenancyId,
  charges,
  readOnly = false,
}: ChargeListProps) {
  const router = useRouter();

  // Track which charge rows are expanded
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  // Track which charge has the payment form open
  const [paymentFormChargeId, setPaymentFormChargeId] = useState<string | null>(
    null
  );
  // Track which payment is being deleted (for loading indicator)
  const [deletingPaymentId, setDeletingPaymentId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function toggleExpanded(chargeId: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(chargeId) ? next.delete(chargeId) : next.add(chargeId);
      return next;
    });
  }

  async function deletePayment(
    chargeId: string,
    paymentId: string
  ) {
    setDeletingPaymentId(paymentId);
    setDeleteError(null);
    try {
      const res = await fetch(
        `/api/landlord/tenancies/${tenancyId}/charges/${chargeId}/payments/${paymentId}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setDeleteError(data.error ?? "Failed to delete payment");
        return;
      }
      router.refresh();
    } catch {
      setDeleteError("Network error — please try again");
    } finally {
      setDeletingPaymentId(null);
    }
  }

  if (charges.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4">
        No rent charges recorded yet.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {deleteError && (
        <p className="text-sm text-destructive">{deleteError}</p>
      )}
      {charges.map((charge) => {
        const isExpanded = expanded.has(charge.id);
        const showPaymentForm =
          !readOnly && paymentFormChargeId === charge.id;

        return (
          <div
            key={charge.id}
            className="border rounded-lg overflow-hidden"
          >
            {/* Charge summary row */}
            <button
              type="button"
              className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-muted/30 transition-colors"
              onClick={() => toggleExpanded(charge.id)}
            >
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">
                    {charge.label ?? fmt(charge.dueDate)}
                  </span>
                  <ChargeStatusBadge status={charge.status} />
                </div>
                <div className="flex gap-4 mt-1 text-xs text-muted-foreground">
                  <span>Due {fmt(charge.dueDate)}</span>
                  <span>
                    ${charge.totalPaid.toFixed(2)} of $
                    {charge.amount.toFixed(2)} paid
                  </span>
                  {charge.balance > 0 && (
                    <span className="text-destructive font-medium">
                      ${charge.balance.toFixed(2)} remaining
                    </span>
                  )}
                </div>
              </div>
              {isExpanded ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
              )}
            </button>

            {/* Expanded detail */}
            {isExpanded && (
              <div className="border-t px-4 py-3 space-y-3 bg-muted/10">
                {/* Payment list */}
                {charge.payments.length > 0 ? (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Payments recorded
                    </p>
                    {charge.payments.map((payment) => (
                      <div
                        key={payment.id}
                        className="flex items-center justify-between text-sm py-1"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-medium">
                            ${Number(payment.amount).toFixed(2)}
                          </span>
                          <span className="text-muted-foreground text-xs">
                            {fmt(payment.paidDate)}
                          </span>
                          {payment.method && (
                            <span className="text-muted-foreground text-xs">
                              · {METHOD_LABELS[payment.method] ?? payment.method}
                            </span>
                          )}
                          {payment.notes && (
                            <span className="text-muted-foreground text-xs italic">
                              {payment.notes}
                            </span>
                          )}
                        </div>
                        {!readOnly && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-muted-foreground hover:text-destructive"
                            disabled={deletingPaymentId === payment.id}
                            onClick={() =>
                              deletePayment(charge.id, payment.id)
                            }
                            title="Remove payment (entered in error)"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No payments recorded.
                  </p>
                )}

                {/* Record payment button / form */}
                {!readOnly && charge.status !== "PAID" && (
                  <>
                    {showPaymentForm ? (
                      <PaymentForm
                        tenancyId={tenancyId}
                        chargeId={charge.id}
                        maxAmount={charge.balance}
                        onSuccess={() => setPaymentFormChargeId(null)}
                        onCancel={() => setPaymentFormChargeId(null)}
                      />
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setPaymentFormChargeId(charge.id)}
                      >
                        Record payment
                      </Button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
