import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, CalendarDays, Clock } from "lucide-react";
import Link from "next/link";
import { DocumentUploadPanel } from "@/components/documents/document-upload-panel";

export const metadata = {
  title: "Upload Documents — MedPrep AI",
};

interface Props {
  params: Promise<{ appointmentId: string }>;
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export default async function UploadDocumentsPage({ params }: Props) {
  const { appointmentId } = await params;
  const supabase = await createClient();
  const adminDb = createAdminClient();

  // ── Auth check ────────────────────────────────────────────
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // ── Fetch appointment (validates ownership) ───────────────
  const { data: appointment } = await adminDb
    .from("appointments")
    .select(
      `
      id,
      scheduled_at,
      status,
      patient_id,
      doctor:profiles!appointments_doctor_id_fkey(full_name)
    `,
    )
    .eq("id", appointmentId)
    .single();

  if (!appointment || appointment.patient_id !== user.id) {
    notFound();
  }

  // ── Fetch existing documents ──────────────────────────────
  const { data: documents } = await supabase
    .from("patient_documents")
    .select("*")
    .eq("appointment_id", appointmentId)
    .order("created_at", { ascending: false });

  const doctor = appointment.doctor as unknown as { full_name: string };

  return (
    <div className="max-w-5xl space-y-5">
      {/* ─── Back link ──────────────────────────────────── */}
      <Link
        href={`/patient/appointments/${appointmentId}`}
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-[--color-primary] transition-colors"
      >
        <ArrowLeft className="size-3.5" />
        Back to appointment
      </Link>

      {/* ─── Context bar ────────────────────────────────── */}
      <Card className="border-border/40 shadow-sm bg-white overflow-hidden">
        <div className="h-0.5 bg-linear-to-r from-[--color-secondary] to-[--color-accent]" />
        <CardContent className="flex items-center gap-3 px-5 py-3">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-[--color-dark]">
              Upload Documents for Dr.&nbsp;{doctor?.full_name ?? "Unknown"}
            </p>
            <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <CalendarDays className="size-3" />
                {formatDate(appointment.scheduled_at)}
              </span>
              <span className="text-border">·</span>
              <span className="flex items-center gap-1">
                <Clock className="size-3" />
                {formatTime(appointment.scheduled_at)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ─── Upload panel ───────────────────────────────── */}
      <Card className="border-border/40 shadow-sm bg-white">
        <CardContent className="p-6">
          <DocumentUploadPanel
            appointmentId={appointmentId}
            initialDocuments={documents ?? []}
          />
        </CardContent>
      </Card>
    </div>
  );
}
