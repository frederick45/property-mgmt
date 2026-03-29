"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DOCUMENT_TYPES, DOCUMENT_VISIBILITIES } from "@/lib/validations";
import { X } from "lucide-react";

const TYPE_LABELS: Record<string, string> = {
  LEASE_AGREEMENT: "Lease Agreement",
  INSPECTION_REPORT: "Inspection Report",
  INVOICE: "Invoice",
  RECEIPT: "Receipt",
  NOTICE: "Notice",
  INSURANCE: "Insurance",
  COMPLIANCE: "Compliance",
  OTHER: "Other",
};

interface LinkOption {
  id: string;
  label: string;
}

interface Props {
  properties: LinkOption[];
  units: (LinkOption & { propertyId: string })[];
  tenancies: (LinkOption & { unitId: string })[];
  maintenanceRequests?: LinkOption[];
  onSuccess?: () => void;
}

export function DocumentUploadForm({
  properties,
  units,
  tenancies,
  maintenanceRequests = [],
  onSuccess,
}: Props) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("OTHER");
  const [visibility, setVisibility] = useState("SHARED");
  const [propertyId, setPropertyId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [tenancyId, setTenancyId] = useState("");
  const [maintenanceRequestId, setMaintenanceRequestId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredUnits = propertyId
    ? units.filter((u) => u.propertyId === propertyId)
    : units;

  const filteredTenancies = unitId
    ? tenancies.filter((t) => t.unitId === unitId)
    : tenancies;

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    if (f && !name) {
      // Pre-fill name from filename (strip extension)
      setName(f.name.replace(/\.[^/.]+$/, ""));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) { setError("Please select a file"); return; }
    setError(null);
    setUploading(true);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("name", name);
      fd.append("description", description);
      fd.append("type", type);
      fd.append("visibility", visibility);
      if (propertyId) fd.append("propertyId", propertyId);
      if (unitId) fd.append("unitId", unitId);
      if (tenancyId) fd.append("tenancyId", tenancyId);
      if (maintenanceRequestId) fd.append("maintenanceRequestId", maintenanceRequestId);

      const res = await fetch("/api/landlord/documents", {
        method: "POST",
        body: fd,
      });

      if (!res.ok) {
        const d = await res.json();
        setError(d.error?.fieldErrors
          ? Object.values(d.error.fieldErrors).flat().join(", ")
          : d.error ?? "Upload failed");
        return;
      }

      // Reset form
      setFile(null);
      setName("");
      setDescription("");
      setType("OTHER");
      setVisibility("SHARED");
      setPropertyId("");
      setUnitId("");
      setTenancyId("");
      setMaintenanceRequestId("");

      onSuccess?.();
      router.refresh();
    } finally {
      setUploading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Upload document</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-sm text-destructive">{error}</p>}

          {/* File picker */}
          <div className="space-y-1">
            <label className="text-sm font-medium">
              File <span className="text-muted-foreground font-normal">(PDF, Word, images — max 20 MB)</span>
            </label>
            {file ? (
              <div className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                <span className="truncate">{file.name}</span>
                <button type="button" onClick={() => setFile(null)} className="ml-2 text-muted-foreground hover:text-foreground">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <input
                type="file"
                accept=".pdf,.doc,.docx,.txt,image/*"
                required
                className="w-full text-sm file:mr-4 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:font-medium"
                onChange={handleFileChange}
              />
            )}
          </div>

          {/* Name */}
          <div className="space-y-1">
            <label className="text-sm font-medium">Display name</label>
            <input
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={200}
              placeholder="e.g. Lease Agreement — Unit 1A 2024"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {/* Type */}
            <div className="space-y-1">
              <label className="text-sm font-medium">Type</label>
              <select
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                {DOCUMENT_TYPES.map((t) => (
                  <option key={t} value={t}>{TYPE_LABELS[t]}</option>
                ))}
              </select>
            </div>

            {/* Visibility */}
            <div className="space-y-1">
              <label className="text-sm font-medium">Visibility</label>
              <select
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
              >
                <option value="SHARED">Shared with tenant</option>
                <option value="LANDLORD_ONLY">Landlord only</option>
              </select>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="text-sm font-medium">
              Description <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <textarea
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[60px] resize-y"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              placeholder="Brief description…"
            />
          </div>

          {/* Linking */}
          <div className="space-y-3 rounded-lg border p-4">
            <p className="text-sm font-medium">Link to (optional)</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Property</label>
                <select
                  className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm"
                  value={propertyId}
                  onChange={(e) => {
                    setPropertyId(e.target.value);
                    setUnitId("");
                    setTenancyId("");
                  }}
                >
                  <option value="">— none —</option>
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Unit</label>
                <select
                  className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm"
                  value={unitId}
                  onChange={(e) => { setUnitId(e.target.value); setTenancyId(""); }}
                  disabled={filteredUnits.length === 0}
                >
                  <option value="">— none —</option>
                  {filteredUnits.map((u) => (
                    <option key={u.id} value={u.id}>{u.label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Tenancy</label>
                <select
                  className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm"
                  value={tenancyId}
                  onChange={(e) => setTenancyId(e.target.value)}
                  disabled={filteredTenancies.length === 0}
                >
                  <option value="">— none —</option>
                  {filteredTenancies.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>

              {maintenanceRequests.length > 0 && (
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Maintenance request</label>
                  <select
                    className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm"
                    value={maintenanceRequestId}
                    onChange={(e) => setMaintenanceRequestId(e.target.value)}
                  >
                    <option value="">— none —</option>
                    {maintenanceRequests.map((m) => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={uploading}>
              {uploading ? "Uploading…" : "Upload"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
