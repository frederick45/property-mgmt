"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { MAINTENANCE_STATUSES } from "@/lib/validations";

const STATUS_LABELS: Record<string, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In Progress",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

interface Props {
  requestId: string;
  currentStatus: string;
}

export function StatusUpdateForm({ requestId, currentStatus }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState(currentStatus);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDirty = status !== currentStatus;

  async function handleSave() {
    if (!isDirty) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/landlord/maintenance/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, note: note.trim() || null }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error ?? "Failed to update status");
        return;
      }
      setNote("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="space-y-1">
        <label className="text-sm font-medium">Status</label>
        <select
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {MAINTENANCE_STATUSES.map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
      </div>
      {isDirty && (
        <div className="space-y-1">
          <label className="text-sm font-medium">
            Note <span className="font-normal text-muted-foreground">(optional — visible to tenant)</span>
          </label>
          <input
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            placeholder="e.g. Scheduled plumber for Thursday"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
          />
        </div>
      )}
      <Button size="sm" onClick={handleSave} disabled={!isDirty || saving}>
        {saving ? "Saving…" : "Update status"}
      </Button>
    </div>
  );
}
