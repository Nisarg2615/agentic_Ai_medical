"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { PatientDocument } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Upload,
  FileText,
  Trash2,
  CheckCircle2,
  AlertCircle,
  CloudUpload,
  FileUp,
} from "lucide-react";

interface DocumentUploadPanelProps {
  appointmentId: string;
  initialDocuments: PatientDocument[];
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTimestamp(dateStr: string) {
  return new Date(dateStr).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

const statusConfig = {
  uploading: {
    label: "Uploading",
    className: "bg-blue-50 text-blue-700 border-blue-200",
    icon: Spinner,
  },
  processing: {
    label: "Processing",
    className: "bg-amber-50 text-amber-700 border-amber-200",
    icon: Spinner,
  },
  ready: {
    label: "Ready",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: CheckCircle2,
  },
  error: {
    label: "Error",
    className: "bg-red-50 text-red-600 border-red-200",
    icon: AlertCircle,
  },
} as const;

export function DocumentUploadPanel({
  appointmentId,
  initialDocuments,
}: DocumentUploadPanelProps) {
  const [documents, setDocuments] =
    useState<PatientDocument[]>(initialDocuments);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Poll for processing documents to check when they become ready
  const pollDocuments = useCallback(async () => {
    const processingDocs = documents.filter(
      (d) => d.status === "processing" || d.status === "uploading",
    );
    if (processingDocs.length === 0) {
      if (pollRef.current) clearInterval(pollRef.current);
      return;
    }

    const supabase = createClient();
    const { data } = await supabase
      .from("patient_documents")
      .select("*")
      .eq("appointment_id", appointmentId)
      .order("created_at", { ascending: false });

    if (data) {
      setDocuments(data);
    }
  }, [documents, appointmentId]);

  useEffect(() => {
    const hasProcessing = documents.some(
      (d) => d.status === "processing" || d.status === "uploading",
    );
    if (hasProcessing && !pollRef.current) {
      pollRef.current = setInterval(pollDocuments, 3000);
    }
    if (!hasProcessing && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [documents, pollDocuments]);

  async function handleFileUpload(file: File) {
    setUploadError(null);

    if (file.type !== "application/pdf") {
      setUploadError("Only PDF files are allowed");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError("File size must be under 10 MB");
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("appointmentId", appointmentId);

      const response = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        setUploadError(result.error || "Upload failed");
        return;
      }

      // Refresh document list
      const supabase = createClient();
      const { data } = await supabase
        .from("patient_documents")
        .select("*")
        .eq("appointment_id", appointmentId)
        .order("created_at", { ascending: false });

      if (data) setDocuments(data);
    } catch {
      setUploadError("Something went wrong. Please try again.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleDelete(documentId: string) {
    const response = await fetch(`/api/documents/${documentId}`, {
      method: "DELETE",
    });

    if (response.ok) {
      setDocuments((prev) => prev.filter((d) => d.id !== documentId));
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(false);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* ─── Left: Upload Zone ──────────────────────────── */}
      <div className="space-y-4">
        <div>
          <h3 className="font-heading font-semibold text-[--color-dark] text-sm">
            Upload Documents
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            PDF medical records, prescriptions, or lab results
          </p>
        </div>

        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => !isUploading && fileInputRef.current?.click()}
          className={`
            relative group cursor-pointer rounded-2xl border-2 border-dashed
            transition-all duration-300 ease-out
            ${
              isDragOver
                ? "border-[--color-primary] bg-[--color-primary]/5 scale-[1.01] shadow-lg shadow-[--color-primary]/10"
                : "border-border/60 bg-linear-to-b from-white to-slate-50/50 hover:border-[--color-secondary]/50 hover:bg-[--color-secondary]/3"
            }
            ${isUploading ? "pointer-events-none opacity-60" : ""}
          `}
        >
          <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
            {isUploading ? (
              <>
                <div className="flex size-14 items-center justify-center rounded-2xl bg-[--color-primary]/10 mb-4">
                  <Spinner className="size-6 text-[--color-primary]" />
                </div>
                <p className="font-heading font-semibold text-sm text-[--color-dark]">
                  Uploading & processing…
                </p>
                <p className="text-xs text-muted-foreground mt-1 max-w-65">
                  Extracting text and generating embeddings. This may take a
                  moment.
                </p>
              </>
            ) : (
              <>
                <div
                  className={`
                    flex size-14 items-center justify-center rounded-2xl mb-4
                    transition-all duration-300
                    ${
                      isDragOver
                        ? "bg-[--color-primary]/15 scale-110"
                        : "bg-linear-to-br from-[--color-primary]/10 to-[--color-secondary]/8 group-hover:from-[--color-primary]/15 group-hover:to-[--color-secondary]/12"
                    }
                  `}
                >
                  {isDragOver ? (
                    <CloudUpload className="size-7 text-[--color-primary] animate-bounce" />
                  ) : (
                    <FileUp className="size-7 text-[--color-primary] transition-transform group-hover:-translate-y-0.5" />
                  )}
                </div>
                <p className="font-heading font-semibold text-sm text-[--color-dark]">
                  {isDragOver
                    ? "Drop your PDF here"
                    : "Drop PDF here or click to browse"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Max 10 MB · PDF only
                </p>
              </>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
            }}
          />
        </div>

        {uploadError && (
          <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 animate-in fade-in slide-in-from-top-1 duration-200">
            <AlertCircle className="size-4 shrink-0" />
            {uploadError}
          </div>
        )}

        {/* Helpful tips */}
        <div className="rounded-xl bg-slate-50/80 border border-border/40 p-4 space-y-2">
          <p className="text-xs font-medium text-[--color-dark]/70">
            What to upload
          </p>
          <ul className="text-xs text-muted-foreground space-y-1.5">
            <li className="flex items-start gap-2">
              <span className="size-1 rounded-full bg-[--color-accent] mt-1.5 shrink-0" />
              Previous medical records or discharge summaries
            </li>
            <li className="flex items-start gap-2">
              <span className="size-1 rounded-full bg-[--color-accent] mt-1.5 shrink-0" />
              Current prescriptions or medication lists
            </li>
            <li className="flex items-start gap-2">
              <span className="size-1 rounded-full bg-[--color-accent] mt-1.5 shrink-0" />
              Lab results or imaging reports
            </li>
          </ul>
        </div>
      </div>

      {/* ─── Right: Document List ──────────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-heading font-semibold text-[--color-dark] text-sm">
              Your Documents
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {documents.length === 0
                ? "No documents uploaded yet"
                : `${documents.length} document${documents.length > 1 ? "s" : ""} uploaded`}
            </p>
          </div>
          {documents.length > 0 && (
            <Badge
              variant="outline"
              className="text-[10px] rounded-full bg-emerald-50 text-emerald-700 border-emerald-200"
            >
              {documents.filter((d) => d.status === "ready").length} ready
            </Badge>
          )}
        </div>

        {documents.length === 0 ? (
          <Card className="border-dashed border-2 border-border/40 bg-muted/20">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-100 mb-3">
                <Upload className="size-5 text-muted-foreground/60" />
              </div>
              <p className="text-sm text-muted-foreground">
                Upload documents to get started
              </p>
              <p className="text-xs text-muted-foreground/60 mt-1">
                They&#39;ll appear here with processing status
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2.5 max-h-120 overflow-y-auto pr-1 scrollbar-thin">
            {documents.map((doc, index) => {
              const status = statusConfig[doc.status];
              const StatusIcon = status.icon;

              return (
                <Card
                  key={doc.id}
                  className="border-border/40 shadow-sm bg-white hover:shadow-md transition-shadow duration-200"
                  style={{
                    animationDelay: `${index * 60}ms`,
                    animation: "fadeSlideIn 0.3s ease-out both",
                  }}
                >
                  <CardContent className="flex items-center gap-3 p-3.5">
                    <div className="flex size-10 items-center justify-center rounded-xl bg-linear-to-br from-[--color-primary]/8 to-[--color-secondary]/6 shrink-0">
                      <FileText className="size-5 text-[--color-primary]" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[--color-dark] truncate">
                        {doc.file_name}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] text-muted-foreground">
                          {formatFileSize(doc.file_size)}
                        </span>
                        <span className="text-border text-[10px]">·</span>
                        <span className="text-[10px] text-muted-foreground">
                          {formatTimestamp(doc.created_at)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-medium rounded-full px-2 py-0.5 gap-1 ${status.className}`}
                      >
                        <StatusIcon className="size-3" />
                        {status.label}
                      </Badge>

                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleDelete(doc.id)}
                        className="size-7 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-50"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Keyframe animation for card entrance */}
      <style jsx global>{`
        @keyframes fadeSlideIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
