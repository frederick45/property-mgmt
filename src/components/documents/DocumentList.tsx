"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Download,
  Trash2,
  Lock,
  Eye,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";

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

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface DocumentRow {
  id: string;
  name: string;
  description?: string | null;
  type: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  visibility?: string; // only present for landlord view
  createdAt: string;
  property?: { name: string } | null;
  unit?: { unitNumber: string } | null;
  tenancy?: { id: string } | null;
  maintenanceRequest?: { id: string; title: string } | null;
}

interface Props {
  documents: DocumentRow[];
  /** If true, show the delete button and visibility badge (landlord view) */
  showManage?: boolean;
}

export function DocumentList({ documents, showManage = false }: Props) {
  const router = useRouter();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [expandedDesc, setExpandedDesc] = useState<Set<string>>(new Set());

  async function handleDelete(id: string) {
    if (!confirm("Delete this document? This cannot be undone.")) return;
    setDeleting(id);
    try {
      await fetch(`/api/landlord/documents/${id}`, { method: "DELETE" });
      router.refresh();
    } finally {
      setDeleting(null);
    }
  }

  function toggleDesc(id: string) {
    setExpandedDesc((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (documents.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4">No documents yet.</p>
    );
  }

  return (
    <div className="space-y-2">
      {documents.map((doc) => {
        const isExpanded = expandedDesc.has(doc.id);
        const context = [
          doc.property?.name,
          doc.unit ? `Unit ${doc.unit.unitNumber}` : null,
          doc.maintenanceRequest ? `Re: ${doc.maintenanceRequest.title}` : null,
        ]
          .filter(Boolean)
          .join(" · ");

        return (
          <Card key={doc.id}>
            <CardContent className="py-3 px-4">
              <div className="flex items-start gap-3">
                <FileText className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-sm truncate">{doc.name}</span>
                    <Badge variant="default" className="text-xs">
                      {TYPE_LABELS[doc.type] ?? doc.type}
                    </Badge>
                    {showManage && doc.visibility && (
                      doc.visibility === "LANDLORD_ONLY" ? (
                        <Badge variant="pending" className="flex items-center gap-1 text-xs">
                          <Lock className="h-2.5 w-2.5" />
                          Landlord only
                        </Badge>
                      ) : (
                        <Badge variant="active" className="flex items-center gap-1 text-xs">
                          <Eye className="h-2.5 w-2.5" />
                          Shared
                        </Badge>
                      )
                    )}
                  </div>

                  {context && (
                    <p className="text-xs text-muted-foreground mt-0.5">{context}</p>
                  )}

                  <p className="text-xs text-muted-foreground mt-0.5">
                    {new Date(doc.createdAt).toLocaleDateString("en-AU", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                    {doc.sizeBytes != null && ` · ${formatBytes(doc.sizeBytes)}`}
                  </p>

                  {doc.description && (
                    <div className="mt-1">
                      <p className={`text-xs text-muted-foreground ${isExpanded ? "" : "line-clamp-1"}`}>
                        {doc.description}
                      </p>
                      {doc.description.length > 80 && (
                        <button
                          type="button"
                          onClick={() => toggleDesc(doc.id)}
                          className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-0.5"
                        >
                          {isExpanded ? (
                            <><ChevronUp className="h-3 w-3" />Less</>
                          ) : (
                            <><ChevronDown className="h-3 w-3" />More</>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={`/api/documents/${doc.id}/download`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0" title="Download">
                      <Download className="h-4 w-4" />
                    </Button>
                  </a>

                  {showManage && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                      title="Delete"
                      disabled={deleting === doc.id}
                      onClick={() => handleDelete(doc.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
