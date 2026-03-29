"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

interface Props {
  landlordUserId: string;
}

export function NewThreadButton({ landlordUserId }: Props) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/messages/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otherUserId: landlordUserId }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error ?? "Failed to start conversation");
        return;
      }
      const thread = await res.json();
      router.push(`/tenant/messages/${thread.id}`);
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      <Button size="sm" onClick={handleClick} disabled={creating}>
        <Plus className="h-4 w-4 mr-1" />
        {creating ? "Starting…" : "New message"}
      </Button>
      {error && <p className="text-xs text-destructive mt-1">{error}</p>}
    </div>
  );
}
