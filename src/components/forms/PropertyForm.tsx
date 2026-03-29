"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface PropertyFormProps {
  initial?: {
    id?: string;
    name?: string;
    address?: string;
    city?: string;
    state?: string;
    postcode?: string;
    country?: string;
  };
  redirectTo?: string;
}

const AU_STATES = ["ACT", "NSW", "NT", "QLD", "SA", "TAS", "VIC", "WA"];

export function PropertyForm({ initial, redirectTo }: PropertyFormProps) {
  const router = useRouter();
  const isEdit = !!initial?.id;

  const [form, setForm] = useState({
    name: initial?.name ?? "",
    address: initial?.address ?? "",
    city: initial?.city ?? "",
    state: initial?.state ?? "QLD",
    postcode: initial?.postcode ?? "",
    country: initial?.country ?? "AU",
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
      ? `/api/landlord/properties/${initial!.id}`
      : "/api/landlord/properties";

    const res = await fetch(url, {
      method: isEdit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      if (data.issues) setFieldErrors(data.issues);
      else setError(data.error ?? "Something went wrong");
      return;
    }

    router.push(redirectTo ?? `/landlord/properties/${data.id}`);
    router.refresh();
  }

  function field(key: keyof typeof form) {
    return fieldErrors[key]?.[0];
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-lg">
      <div className="space-y-2">
        <Label htmlFor="name">Property name</Label>
        <Input
          id="name"
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
          placeholder="e.g. Riverside Apartments"
        />
        {field("name") && <p className="text-xs text-destructive">{field("name")}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="address">Street address</Label>
        <Input
          id="address"
          value={form.address}
          onChange={(e) => set("address", e.target.value)}
          placeholder="e.g. 12 River Street"
        />
        {field("address") && <p className="text-xs text-destructive">{field("address")}</p>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="city">City / Suburb</Label>
          <Input
            id="city"
            value={form.city}
            onChange={(e) => set("city", e.target.value)}
            placeholder="e.g. Brisbane"
          />
          {field("city") && <p className="text-xs text-destructive">{field("city")}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="postcode">Postcode</Label>
          <Input
            id="postcode"
            value={form.postcode}
            onChange={(e) => set("postcode", e.target.value)}
            placeholder="e.g. 4000"
          />
          {field("postcode") && (
            <p className="text-xs text-destructive">{field("postcode")}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="state">State</Label>
          <select
            id="state"
            value={form.state}
            onChange={(e) => set("state", e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {AU_STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="country">Country</Label>
          <Input
            id="country"
            value={form.country}
            onChange={(e) => set("country", e.target.value)}
          />
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={loading}>
          {loading ? "Saving…" : isEdit ? "Save changes" : "Create property"}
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
