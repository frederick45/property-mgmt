"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { MaintenanceStatusBadge } from "@/components/ui/badge";
import { MessageSquare, Lock, Activity } from "lucide-react";

type Comment = {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string };
  isLandlord?: boolean;
};

type InternalNote = {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string };
};

type StatusEvent = {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: string;
  changedBy: { id: string; role: string };
};

type TimelineItem =
  | { kind: "comment"; data: Comment }
  | { kind: "note"; data: InternalNote }
  | { kind: "status"; data: StatusEvent };

interface Props {
  requestId: string;
  comments: Comment[];
  internalNotes?: InternalNote[]; // only present for landlord view
  statusHistory: StatusEvent[];
  currentUserId: string;
  isClosed: boolean;
  // Which endpoint to POST comments to
  commentEndpoint: string;
  // For landlord internal notes
  notesEndpoint?: string;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const STATUS_LABEL: Record<string, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In Progress",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

export function MaintenanceTimeline({
  requestId,
  comments,
  internalNotes,
  statusHistory,
  currentUserId,
  isClosed,
  commentEndpoint,
  notesEndpoint,
}: Props) {
  const router = useRouter();
  const [commentBody, setCommentBody] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const [submittingNote, setSubmittingNote] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Merge all events into a unified timeline sorted by date
  const items: TimelineItem[] = [
    ...comments.map((c) => ({ kind: "comment" as const, data: c, ts: c.createdAt })),
    ...(internalNotes ?? []).map((n) => ({ kind: "note" as const, data: n, ts: n.createdAt })),
    ...statusHistory.map((s) => ({ kind: "status" as const, data: s, ts: s.createdAt })),
  ].sort((a, b) => a.ts.localeCompare(b.ts));

  async function postComment() {
    if (!commentBody.trim()) return;
    setError(null);
    setSubmittingComment(true);
    try {
      const res = await fetch(commentEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: commentBody }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error ?? "Failed to post comment");
        return;
      }
      setCommentBody("");
      router.refresh();
    } finally {
      setSubmittingComment(false);
    }
  }

  async function postNote() {
    if (!noteBody.trim() || !notesEndpoint) return;
    setError(null);
    setSubmittingNote(true);
    try {
      const res = await fetch(notesEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: noteBody }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error ?? "Failed to save note");
        return;
      }
      setNoteBody("");
      router.refresh();
    } finally {
      setSubmittingNote(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Timeline */}
      <div className="space-y-3">
        {items.length === 0 && (
          <p className="text-sm text-muted-foreground">No activity yet.</p>
        )}
        {items.map((item) => {
          if (item.kind === "status") {
            const s = item.data;
            return (
              <div key={s.id} className="flex items-start gap-3 text-sm">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary">
                  <Activity className="h-3 w-3 text-muted-foreground" />
                </span>
                <div>
                  <span className="text-muted-foreground">Status changed to </span>
                  <MaintenanceStatusBadge status={s.toStatus} />
                  {s.note && (
                    <p className="text-muted-foreground mt-0.5 italic">&ldquo;{s.note}&rdquo;</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-0.5">{formatDate(s.createdAt)}</p>
                </div>
              </div>
            );
          }

          if (item.kind === "note") {
            const n = item.data;
            return (
              <div key={n.id} className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-sm">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <Lock className="h-3 w-3 text-amber-600" />
                  <span className="text-xs font-medium text-amber-700">Internal note</span>
                  <span className="ml-auto text-xs text-muted-foreground">{formatDate(n.createdAt)}</span>
                </div>
                <p className="whitespace-pre-wrap text-amber-900">{n.body}</p>
              </div>
            );
          }

          // comment
          const c = item.data;
          const isMine = c.author.id === currentUserId;
          return (
            <div
              key={c.id}
              className={`rounded-lg border p-3 text-sm ${
                isMine ? "border-blue-200 bg-blue-50/50" : "border-border bg-muted/30"
              }`}
            >
              <div className="flex items-center gap-1.5 mb-1.5">
                <MessageSquare className="h-3 w-3 text-muted-foreground" />
                <span className="text-xs font-medium">
                  {isMine ? "You" : c.isLandlord ? "Landlord" : "Tenant"}
                </span>
                <span className="ml-auto text-xs text-muted-foreground">{formatDate(c.createdAt)}</span>
              </div>
              <p className="whitespace-pre-wrap">{c.body}</p>
            </div>
          );
        })}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {/* Comment form */}
      {!isClosed && (
        <div className="space-y-2 border-t pt-4">
          <label className="text-sm font-medium">Add comment</label>
          <textarea
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[80px] resize-y"
            placeholder="Add a follow-up comment…"
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={postComment}
              disabled={submittingComment || !commentBody.trim()}
            >
              {submittingComment ? "Posting…" : "Post comment"}
            </Button>
          </div>
        </div>
      )}

      {/* Internal note form (landlord only) */}
      {notesEndpoint && !isClosed && (
        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/40 p-4">
          <div className="flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-amber-600" />
            <label className="text-sm font-medium text-amber-800">Add internal note</label>
            <span className="text-xs text-amber-600">(never visible to tenant)</span>
          </div>
          <textarea
            className="w-full rounded-md border border-amber-200 bg-white px-3 py-2 text-sm min-h-[70px] resize-y"
            placeholder="Private note for landlord records only…"
            value={noteBody}
            onChange={(e) => setNoteBody(e.target.value)}
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="outline"
              onClick={postNote}
              disabled={submittingNote || !noteBody.trim()}
            >
              {submittingNote ? "Saving…" : "Save note"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
