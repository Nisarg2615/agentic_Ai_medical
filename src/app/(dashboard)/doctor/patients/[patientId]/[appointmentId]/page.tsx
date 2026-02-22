import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  FileText,
  Download,
  File,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import Link from "next/link";
import { DocumentChat } from "@/components/doctor/document-chat";
import { TriageSummary } from "@/components/doctor/triage-summary";
import { ScribePanel } from "@/components/doctor/scribe-panel";

export const metadata = {
  title: "Appointment Review — Triova Ai",
};

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const urgencyConfig: Record<
  string,
  { label: string; bg: string; text: string; border: string }
> = {
  routine: {
    label: "Routine",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-200",
  },
  urgent: {
    label: "Urgent",
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200",
  },
  emergency: {
    label: "Emergency",
    bg: "bg-red-50",
    text: "text-red-700",
    border: "border-red-200",
  },
};

export default async function DoctorAppointmentReviewPage({
  params,
}: {
  params: Promise<{ patientId: string; appointmentId: string }>;
}) {
  const { patientId, appointmentId } = await params;
  const supabase = await createClient();
  const adminDb = createAdminClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Fetch appointment (verify doctor owns it)
  const { data: appointment } = await adminDb
    .from("appointments")
    .select(
      `
      id,
      scheduled_at,
      status,
      urgency,
      duration_minutes,
      chief_complaint,
      doctor_id,
      patient_id,
      consultation_transcript,
      consultation_analysis
    `,
    )
    .eq("id", appointmentId)
    .eq("doctor_id", user.id)
    .eq("patient_id", patientId)
    .single();

  if (!appointment) notFound();

  // Fetch patient profile
  const { data: patient } = await adminDb
    .from("profiles")
    .select("full_name, avatar_url")
    .eq("id", patientId)
    .single();

  if (!patient) notFound();

  // Fetch doctor profile for display name
  const { data: doctorProfile } = await adminDb
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .single();

  // Fetch uploaded documents
  const { data: documents } = await adminDb
    .from("patient_documents")
    .select(
      "id, file_name, file_size, mime_type, status, created_at, file_path",
    )
    .eq("appointment_id", appointmentId)
    .order("created_at", { ascending: false });

  // Fetch triage record
  const { data: triageRecord } = await adminDb
    .from("triage_records")
    .select("id, chief_complaint, ai_summary, urgency_assessment, created_at")
    .eq("appointment_id", appointmentId)
    .maybeSingle();

  const hasDocuments = (documents?.length ?? 0) > 0;
  const urgency = urgencyConfig[appointment.urgency ?? "routine"];

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Back navigation */}
      <Button
        variant="ghost"
        size="sm"
        asChild
        className="text-muted-foreground hover:text-[--color-dark] -ml-2"
      >
        <Link href={`/doctor/patients/${patientId}`}>
          <ArrowLeft className="size-4" />
          Back to Patient
        </Link>
      </Button>

      {/* Appointment info header */}
      <Card className="border-border/40 shadow-sm bg-white overflow-hidden">
        <div className="h-1 bg-linear-to-r from-[--color-primary] via-[--color-secondary] to-[--color-accent]" />
        <CardContent className="flex items-center gap-4 p-5">
          <Avatar className="size-12 ring-2 ring-border/50 shrink-0">
            <AvatarFallback className="bg-slate-100 text-slate-600 font-semibold text-sm">
              {getInitials(patient.full_name)}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0">
            <p className="font-heading font-bold text-[--color-dark]">
              {patient.full_name}
            </p>
            <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <CalendarDays className="size-3.5" />
                {formatDate(appointment.scheduled_at)}
              </span>
              <span className="text-border">·</span>
              <span className="flex items-center gap-1">
                <Clock className="size-3.5" />
                {formatTime(appointment.scheduled_at)}
              </span>
              {appointment.chief_complaint && (
                <>
                  <span className="text-border">·</span>
                  <span className="truncate max-w-48">
                    {appointment.chief_complaint}
                  </span>
                </>
              )}
            </div>
          </div>

          <Badge
            variant="outline"
            className={`text-[10px] font-medium rounded-full px-2.5 py-0.5 ${urgency.bg} ${urgency.text} ${urgency.border}`}
          >
            {urgency.label}
          </Badge>
        </CardContent>
      </Card>

      {/* AI Scribe Panel */}
      <ScribePanel
        appointmentId={appointmentId}
        patientId={patientId}
        doctorId={user.id}
        doctorName={doctorProfile?.full_name ?? "Doctor"}
        patientName={patient.full_name}
        existingTranscript={
          appointment.consultation_transcript as
            | {
                speaker: string;
                label: string;
                text: string;
                timestamp: number;
                is_final: boolean;
              }[]
            | null
        }
        existingAnalysis={appointment.consultation_analysis ?? null}
      />

      {/* Main content: Documents + Chat side by side */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Left panel: Documents + Triage */}
        <div className="lg:col-span-2 space-y-4">
          {/* Triage Summary */}
          {triageRecord && (
            <Card className="border-border/40 shadow-sm bg-white">
              <CardHeader className="pb-2">
                <CardTitle className="font-heading text-sm flex items-center gap-2">
                  <AlertTriangle className="size-4 text-violet-600" />
                  Triage Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {triageRecord.chief_complaint && (
                  <div>
                    <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                      Chief Complaint
                    </p>
                    <p className="text-sm text-[--color-dark] mt-0.5">
                      {triageRecord.chief_complaint}
                    </p>
                  </div>
                )}
                {triageRecord.urgency_assessment && (
                  <div>
                    <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                      Urgency
                    </p>
                    <Badge
                      variant="outline"
                      className={`mt-0.5 text-[10px] rounded-full px-2 py-0.5 ${
                        urgencyConfig[triageRecord.urgency_assessment]?.bg ?? ""
                      } ${urgencyConfig[triageRecord.urgency_assessment]?.text ?? ""} ${
                        urgencyConfig[triageRecord.urgency_assessment]
                          ?.border ?? ""
                      }`}
                    >
                      {triageRecord.urgency_assessment}
                    </Badge>
                  </div>
                )}
                {triageRecord.ai_summary && (
                  <div>
                    <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
                      AI Summary
                    </p>
                    <div className="prose prose-sm max-w-none">
                      <TriageSummary summary={triageRecord.ai_summary} />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Uploaded Documents */}
          <Card className="border-border/40 shadow-sm bg-white">
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-sm flex items-center gap-2">
                <FileText className="size-4 text-[--color-primary]" />
                Uploaded Documents
                {hasDocuments && (
                  <Badge
                    variant="secondary"
                    className="text-[10px] rounded-full ml-auto"
                  >
                    {documents!.length}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!hasDocuments ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  No documents uploaded by patient
                </p>
              ) : (
                <div className="space-y-2">
                  {documents!.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center gap-3 rounded-xl border border-border/40 p-3 hover:bg-slate-50/50 transition-colors"
                    >
                      <div className="flex size-9 items-center justify-center rounded-lg bg-red-50 shrink-0">
                        <File className="size-4 text-red-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[--color-dark] truncate">
                          {doc.file_name}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-muted-foreground">
                          <span>{formatBytes(doc.file_size)}</span>
                          <span className="text-border">·</span>
                          {doc.status === "ready" ? (
                            <span className="flex items-center gap-0.5 text-emerald-600">
                              <CheckCircle2 className="size-3" />
                              Indexed
                            </span>
                          ) : doc.status === "processing" ? (
                            <span className="text-amber-600">Processing…</span>
                          ) : (
                            <span className="text-red-500">Error</span>
                          )}
                        </div>
                      </div>
                      <a
                        href={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/medical-documents/${doc.file_path}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0"
                      >
                        <Button
                          variant="ghost"
                          size="sm"
                          className="size-8 p-0 text-muted-foreground hover:text-[--color-primary]"
                        >
                          <Download className="size-3.5" />
                        </Button>
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right panel: AI Chat */}
        <div className="lg:col-span-3 h-[600px]">
          <DocumentChat
            appointmentId={appointmentId}
            patientName={patient.full_name}
            hasDocuments={hasDocuments}
          />
        </div>
      </div>
    </div>
  );
}
