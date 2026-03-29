"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface PaymentFormProps {
  tenancyId: string;
  chargeId: string;
  /** Maximum allowed amount (remaining balance on the charge) */
  maxAmount: number;
  onSuccess: () => void;
  onCancel: () => void;
}

const PAYMENT_METHODS = [
  { value: "", label: "Select method (optional)" },
  { value: "CASH", label: "Cash" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "DIRECT_DEBIT", label: "Direct debit" },
  { value: "OTHER", label: "Other" },
];

export function PaymentForm({
  tenancyId,
  chargeId,
  maxAmount,
  onSuccess,
  onCancel,
}: PaymentFormProps) {
  const router = useRouter();
  const today = new Date().toISOString().split("T")[0];

  const [amount, setAmount] = useState(maxAmount.toFixed(2));
  const [paidDate, setPaidDate] = useState(today);
  const [method, setMethod] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setLoading(true);

    const res = await fetch(
      `/api/landlord/tenancies/${tenancyId}/charges/${chargeId}/payments`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(amount),
          paidDate,
          method: method || null,
          notes: notes || null,
        }),
      }
    );

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      if (data.issues) setFieldErrors(data.issues);
      else setError(data.error ?? "Something went wrong");
      return;
    }

    router.refresh();
    onSuccess();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="border rounded-lg p-3 bg-muted/20 space-y-3 mt-2"
    >
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        Record payment
      </p>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor={`amount-${chargeId}`} className="text-xs">
            Amount ($)
          </Label>
          <Input
            id={`amount-${chargeId}`}
            type="number"
            min={0.01}
            max={maxAmount}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="h-8 text-sm"
          />
          <p className="text-xs text-muted-foreground">
            Max: ${maxAmount.toFixed(2)}
          </p>
          {fieldErrors.amount?.[0] && (
            <p className="text-xs text-destructive">{fieldErrors.amount[0]}</p>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor={`date-${chargeId}`} className="text-xs">
            Date received
          </Label>
          <Input
            id={`date-${chargeId}`}
            type="date"
            value={paidDate}
            onChange={(e) => setPaidDate(e.target.value)}
            className="h-8 text-sm"
          />
          {fieldErrors.paidDate?.[0] && (
            <p className="text-xs text-destructive">
              {fieldErrors.paidDate[0]}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor={`method-${chargeId}`} className="text-xs">
          Payment method
        </Label>
        <Select
          id={`method-${chargeId}`}
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className="h-8 text-sm"
        >
          {PAYMENT_METHODS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="space-y-1">
        <Label htmlFor={`notes-${chargeId}`} className="text-xs">
          Notes (optional)
        </Label>
        <Textarea
          id={`notes-${chargeId}`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="min-h-[48px] text-sm"
          placeholder="e.g. Reference number, cheque no."
        />
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={loading}>
          {loading ? "Saving…" : "Save payment"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onCancel}
          disabled={loading}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
