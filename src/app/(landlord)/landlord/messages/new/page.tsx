"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";

interface Tenant {
  id: string; // User.id
  name: string;
}

export default function NewThreadPage() {
  const router = useRouter();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [otherUserId, setOtherUserId] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Fetch tenants the landlord can message
    fetch("/api/landlord/tenants")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setTenants(
            data.map((t: { user: { id: string }; firstName: string; lastName: string }) => ({
              id: t.user.id,
              name: `${t.firstName} ${t.lastName}`,
            }))
          );
        }
      });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!otherUserId) { setError("Please select a tenant"); return; }
    if (!body.trim()) { setError("Please enter a message"); return; }
    setError(null);
    setSubmitting(true);

    try {
      // Create thread
      const threadRes = await fetch("/api/messages/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otherUserId, subject: subject.trim() || undefined }),
      });
      if (!threadRes.ok) {
        const d = await threadRes.json();
        setError(d.error ?? "Failed to create thread");
        return;
      }
      const thread = await threadRes.json();

      // Send first message
      await fetch(`/api/messages/threads/${thread.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });

      router.push(`/landlord/messages/${thread.id}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/landlord/messages">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-2xl font-semibold">New message</h1>
        <p className="text-muted-foreground text-sm mt-1">Start a conversation with a tenant.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Compose</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="space-y-1">
              <label className="text-sm font-medium">To</label>
              <select
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={otherUserId}
                onChange={(e) => setOtherUserId(e.target.value)}
                required
              >
                <option value="">— select tenant —</option>
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium">
                Subject <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <input
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={120}
                placeholder="e.g. Rent increase notice"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium">Message</label>
              <textarea
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[120px] resize-y"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                required
                maxLength={4000}
                placeholder="Write your message…"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={submitting}>
                {submitting ? "Sending…" : "Send message"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
