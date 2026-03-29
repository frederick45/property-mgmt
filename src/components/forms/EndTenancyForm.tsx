"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface EndTenancyFormProps {
  tenancyId: string;
}

export function EndTenancyForm({ tenancyId }: EndTenancyFormProps) {
  const router = useRouter();
  const today = new Date().toISOString().split("T")[0];
  const [endDate, setEndDate] = useState(today);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleEnd() {
    setError(null);
    setLoading(true);

    const res = await fetch(`/api/landlord/tenancies/${tenancyId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endDate }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error ?? "Something went wrong");
      return;
    }

    router.refresh();
  }

  if (!confirm) {
    return (
      <Button
        variant="destructive"
        size="sm"
        onClick={() => setConfirm(true)}
      >
        End tenancy
      </Button>
    );
  }

  return (
    <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 space-y-3 max-w-xs">
      <p className="text-sm font-medium text-destructive">End this tenancy?</p>
      <div className="space-y-1">
        <Label htmlFor="endDate" className="text-xs">
          End date
        </Label>
        <Input
          id="endDate"
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="h-8 text-sm"
        />
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="destructive"
          onClick={handleEnd}
          disabled={loading}
        >
          {loading ? "Ending…" : "Confirm"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setConfirm(false)}
          disabled={loading}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
