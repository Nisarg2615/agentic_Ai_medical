import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  FileUp,
  Stethoscope,
  CalendarDays,
  Clock,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
} from "lucide-react";
import Link from "next/link";

export const metadata = {
  title: "Appointment — MedPrep AI",
};

interface Props {
  params: Promise<{ appointmentId: string }>;
}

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
    weekday: "long",
    month: "long",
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

const statusStyles: Record<string, string> = {
  scheduled: "bg-blue-50 text-blue-700 border-blue-200",
  triage_in_progress: "bg-violet-50 text-violet-700 border-violet-200",
  triage_complete: "bg-emerald-50 text-emerald-700 border-emerald-200",
  in_consultation: "bg-sky-50 text-sky-700 border-sky-200",
  completed: "bg-slate-50 text-slate-600 border-slate-200",
  cancelled: "bg-red-50 text-red-500 border-red-200",
};

function formatStatus(status: string) {
  return status.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

export default async function AppointmentDetailPage({ params }: Props) {
  const { appointmentId } = await params;
  const supabase = await createClient();
  const adminDb = createAdminClient();

  // ── Auth check ────────────────────────────────────────────
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // ── Fetch appointment + doctor ────────────────────────────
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
      doctor:profiles!appointments_doctor_id_fkey(full_name, avatar_url)
    `,
    )
    .eq("id", appointmentId)
    .single();

  if (!appointment || appointment.patient_id !== user.id) {
    notFound();
  }

  // ── Fetch uploaded documents count ────────────────────────
  const { count: docCount } = await supabase
    .from("patient_documents")
    .select("id", { count: "exact", head: true })
    .eq("appointment_id", appointmentId);

  // ── Fetch triage record ───────────────────────────────────
  const { data: triageRecord } = await supabase
    .from("triage_records")
    .select("id")
    .eq("appointment_id", appointmentId)
    .maybeSingle();

  const doctor = appointment.doctor as unknown as {
    full_name: string;
    avatar_url: string | null;
  };

  const hasDocuments = (docCount ?? 0) > 0;
  const hasTriage = !!triageRecord;

  return (
    <div className="max-w-5xl space-y-6">
      {/* ─── Back link + Header ─────────────────────────── */}
      <div className="space-y-4">
        <Link
          href="/patient/appointments"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-[--color-primary] transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          Back to appointments
        </Link>

        <Card className="border-border/40 shadow-sm bg-white overflow-hidden">
          {/* Accent top bar */}
          <div className="h-1 bg-linear-to-r from-[--color-primary] via-[--color-secondary] to-[--color-accent]" />
          <CardContent className="flex items-center gap-4 p-5">
            <Avatar className="size-12 ring-2 ring-[--color-primary]/10 shrink-0">
              <AvatarFallback className="bg-linear-to-br from-[--color-primary]/15 to-[--color-secondary]/10 text-[--color-primary] font-semibold text-sm">
                {getInitials(doctor?.full_name ?? "Dr")}
              </AvatarFallback>
            </Avatar>

            <div className="flex-1 min-w-0">
              <p className="font-heading font-bold text-[--color-dark]">
                Dr. {doctor?.full_name ?? "Unknown"}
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
                {appointment.duration_minutes && (
                  <>
                    <span className="text-border">·</span>
                    <span>{appointment.duration_minutes} min</span>
                  </>
                )}
              </div>
            </div>

            <Badge
              variant="outline"
              className={`text-[11px] font-medium rounded-full px-3 py-1 ${
                statusStyles[appointment.status ?? "scheduled"]
              }`}
            >
              {formatStatus(appointment.status ?? "scheduled")}
            </Badge>
          </CardContent>
        </Card>
      </div>

      {/* ─── Preparation Steps (Tiles) ──────────────────── */}
      <div>
        <h2 className="font-heading font-bold text-lg text-[--color-dark] mb-1">
          Prepare for your appointment
        </h2>
        <p className="text-sm text-muted-foreground mb-4">
          Complete these steps before your visit to help your doctor provide the
          best care.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* ── Step 1: Upload Documents ──────────────────── */}
          <Link
            href={`/patient/appointments/${appointmentId}/upload`}
            className="group"
          >
            <Card className="border-border/40 bg-white shadow-sm hover:shadow-md hover:border-[--color-primary]/30 transition-all duration-200 h-full overflow-hidden">
              <div className="h-0.5 bg-linear-to-r from-[--color-secondary] to-[--color-accent] opacity-0 group-hover:opacity-100 transition-opacity" />
              <CardContent className="p-5 flex flex-col h-full">
                <div className="flex items-start gap-3.5 mb-4">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-[--color-secondary]/10 text-[--color-secondary] shrink-0">
                    <FileUp className="size-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[--color-secondary] uppercase tracking-wider">
                        Step 1
                      </span>
                      {hasDocuments && (
                        <Badge
                          variant="outline"
                          className="text-[10px] border-emerald-200 text-emerald-600 bg-emerald-50 rounded-full px-2 py-0"
                        >
                          <CheckCircle2 className="size-3 mr-0.5" />
                          {docCount} uploaded
                        </Badge>
                      )}
                    </div>
                    <h3 className="font-heading font-semibold text-[--color-dark] mt-0.5">
                      Upload Documents
                    </h3>
                  </div>
                </div>

                <p className="text-sm text-muted-foreground leading-relaxed flex-1">
                  Upload medical records, prescriptions, or lab results to give
                  your doctor more context.{" "}
                  <span className="text-muted-foreground/60">Optional</span>
                </p>

                <div className="flex items-center gap-1.5 mt-4 text-xs font-medium text-[--color-secondary] group-hover:gap-2.5 transition-all">
                  {hasDocuments ? (
                    <>
                      <FileText className="size-3.5" />
                      Manage documents
                    </>
                  ) : (
                    <>
                      <FileUp className="size-3.5" />
                      Upload files
                    </>
                  )}
                  <ArrowRight className="size-3.5" />
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* ── Step 2: Medical Triage ───────────────────── */}
          <Card className="border-border/40 bg-white shadow-sm h-full overflow-hidden">
            <CardContent className="p-5 flex flex-col h-full">
              <div className="flex items-start gap-3.5 mb-4">
                <div className="flex size-10 items-center justify-center rounded-xl bg-[--color-primary]/10 text-[--color-primary] shrink-0">
                  <Stethoscope className="size-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[--color-primary] uppercase tracking-wider">
                      Step 2
                    </span>
                    {hasTriage && (
                      <Badge
                        variant="outline"
                        className="text-[10px] border-emerald-200 text-emerald-600 bg-emerald-50 rounded-full px-2 py-0"
                      >
                        <CheckCircle2 className="size-3 mr-0.5" />
                        Completed
                      </Badge>
                    )}
                  </div>
                  <h3 className="font-heading font-semibold text-[--color-dark] mt-0.5">
                    Medical Triage
                  </h3>
                </div>
              </div>

              <p className="text-sm text-muted-foreground leading-relaxed flex-1">
                An AI-powered health assessment that helps your doctor
                understand your symptoms before the visit.
              </p>

              <div className="mt-4">
                {hasTriage ? (
                  <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-700">
                    <CheckCircle2 className="size-4 shrink-0" />
                    Triage completed — your doctor will review the results.
                  </div>
                ) : (
                  <Button
                    asChild
                    className="rounded-xl shadow-md shadow-[--color-primary]/20 w-full sm:w-auto"
                  >
                    <Link href={`/patient/triage/${appointmentId}`}>
                      <Stethoscope className="size-4" />
                      Start Triage
                      <ArrowRight className="size-4 ml-1" />
                    </Link>
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
