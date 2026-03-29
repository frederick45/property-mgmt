"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface UnitFormProps {
  propertyId: string;
  initial?: {
    id?: string;
    unitNumber?: string;
    bedrooms?: number | null;
    bathrooms?: number | null;
    weeklyRent?: number | null;
  };
  redirectTo?: string;
}

export function UnitForm({ propertyId, initial, redirectTo }: UnitFormProps) {
  const router = useRouter();
  const isEdit = !!initial?.id;

  const [form, setForm] = useState({
    unitNumber: initial?.unitNumber ?? "",
    bedrooms: initial?.bedrooms != null ? String(initial.bedrooms) : "",
    bathrooms: initial?.bathrooms != null ? String(initial.bathrooms) : "",
    weeklyRent: initial?.weeklyRent != null ? String(initial.weeklyRent) : "",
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

    const url = isEdit
      ? `/api/landlord/properties/${propertyId}/units/${initial!.id}`
      : `/api/landlord/properties/${propertyId}/units`;

    const res = await fetch(url, {
      method: isEdit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        unitNumber: form.unitNumber,
        bedrooms: form.bedrooms !== "" ? Number(form.bedrooms) : null,
        bathrooms: form.bathrooms !== "" ? Number(form.bathrooms) : null,
        weeklyRent: form.weeklyRent !== "" ? Number(form.weeklyRent) : null,
      }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      if (data.issues) setFieldErrors(data.issues);
      else setError(data.error ?? "Something went wrong");
      return;
    }

    router.push(
      redirectTo ??
        `/landlord/properties/${propertyId}/units/${data.id}`
    );
    router.refresh();
  }

  function field(key: string) {
    return fieldErrors[key]?.[0];
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-lg">
      <div className="space-y-2">
        <Label htmlFor="unitNumber">Unit number / identifier</Label>
        <Input
          id="unitNumber"
          value={form.unitNumber}
          onChange={(e) => set("unitNumber", e.target.value)}
          placeholder="e.g. 1A, Ground Floor, Studio 2"
        />
        {field("unitNumber") && (
          <p className="text-xs text-destructive">{field("unitNumber")}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="bedrooms">Bedrooms</Label>
          <Input
            id="bedrooms"
            type="number"
            min={0}
            max={20}
            value={form.bedrooms}
            onChange={(e) => set("bedrooms", e.target.value)}
            placeholder="Optional"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="bathrooms">Bathrooms</Label>
          <Input
            id="bathrooms"
            type="number"
            min={0}
            max={20}
            value={form.bathrooms}
            onChange={(e) => set("bathrooms", e.target.value)}
            placeholder="Optional"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="weeklyRent">Advertised weekly rent ($)</Label>
        <Input
          id="weeklyRent"
          type="number"
          min={0}
          step="0.01"
          value={form.weeklyRent}
          onChange={(e) => set("weeklyRent", e.target.value)}
          placeholder="Optional — actual rent is set on the tenancy"
        />
        {field("weeklyRent") && (
          <p className="text-xs text-destructive">{field("weeklyRent")}</p>
        )}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={loading}>
          {loading ? "Saving…" : isEdit ? "Save changes" : "Create unit"}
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
