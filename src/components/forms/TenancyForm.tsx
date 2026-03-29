"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

interface AvailableUnit {
  id: string;
  unitNumber: string;
  propertyName: string;
}

interface AvailableTenant {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

interface TenancyFormProps {
  availableUnits: AvailableUnit[];
  availableTenants: AvailableTenant[];
  prefillUnitId?: string;
  prefillTenantId?: string;
}

const FREQUENCY_LABELS: Record<string, string> = {
  WEEKLY: "Weekly",
  FORTNIGHTLY: "Fortnightly",
  MONTHLY: "Monthly",
};

export function TenancyForm({
  availableUnits,
  availableTenants,
  prefillUnitId,
  prefillTenantId,
}: TenancyFormProps) {
  const router = useRouter();

  const today = new Date().toISOString().split("T")[0];

  const [form, setForm] = useState({
    unitId: prefillUnitId ?? "",
    tenantProfileId: prefillTenantId ?? "",
    startDate: today,
    rentAmount: "",
    rentFrequency: "WEEKLY",
  });
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(false);

  function set(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
    setFieldErrors((e) => ({ ...e, [field]: [] }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const res = await fetch("/api/landlord/tenancies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        rentAmount: Number(form.rentAmount),
      }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      if (data.issues) setFieldErrors(data.issues);
      else setError(data.error ?? "Something went wrong");
      return;
    }

    router.push(`/landlord/tenancies/${data.id}`);
    router.refresh();
  }

  function field(key: string) {
    return fieldErrors[key]?.[0];
  }

  if (availableUnits.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No vacant units available. Add a unit or end an existing tenancy first.
      </p>
    );
  }

  if (availableTenants.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No tenants without an active tenancy. Create a tenant account first.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-lg">
      <div className="space-y-2">
        <Label htmlFor="unitId">Unit</Label>
        <Select
          id="unitId"
          value={form.unitId}
          onChange={(e) => set("unitId", e.target.value)}
          disabled={!!prefillUnitId}
        >
          <option value="">Select a unit…</option>
          {availableUnits.map((u) => (
            <option key={u.id} value={u.id}>
              {u.propertyName} — Unit {u.unitNumber}
            </option>
          ))}
        </Select>
        {field("unitId") && (
          <p className="text-xs text-destructive">{field("unitId")}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="tenantProfileId">Tenant</Label>
        <Select
          id="tenantProfileId"
          value={form.tenantProfileId}
          onChange={(e) => set("tenantProfileId", e.target.value)}
          disabled={!!prefillTenantId}
        >
          <option value="">Select a tenant…</option>
          {availableTenants.map((t) => (
            <option key={t.id} value={t.id}>
              {t.firstName} {t.lastName} ({t.email})
            </option>
          ))}
        </Select>
        {field("tenantProfileId") && (
          <p className="text-xs text-destructive">{field("tenantProfileId")}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="startDate">Start date</Label>
        <Input
          id="startDate"
          type="date"
          value={form.startDate}
          onChange={(e) => set("startDate", e.target.value)}
        />
        {field("startDate") && (
          <p className="text-xs text-destructive">{field("startDate")}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="rentAmount">Rent amount ($)</Label>
          <Input
            id="rentAmount"
            type="number"
            min={0}
            step="0.01"
            value={form.rentAmount}
            onChange={(e) => set("rentAmount", e.target.value)}
            placeholder="e.g. 480"
          />
          {field("rentAmount") && (
            <p className="text-xs text-destructive">{field("rentAmount")}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="rentFrequency">Frequency</Label>
          <Select
            id="rentFrequency"
            value={form.rentFrequency}
            onChange={(e) => set("rentFrequency", e.target.value)}
          >
            {Object.entries(FREQUENCY_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={loading}>
          {loading ? "Creating…" : "Start tenancy"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={loading}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
