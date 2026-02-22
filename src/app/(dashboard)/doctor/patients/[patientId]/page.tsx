import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock,
  FileText,
  Pill,
  AlertTriangle,
  Heart,
  Phone,
  User,
  MessageSquare,
} from "lucide-react";

export const metadata = {
  title: "Patient Detail — MedPrep AI",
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

export default async function PatientDetailPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  const { patientId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Fetch patient profile (use admin client to bypass RLS for cross-user reads)
  const adminDb = createAdminClient();
  const { data: patientProfile } = await adminDb
    .from("profiles")
    .select("full_name, avatar_url, phone")
    .eq("id", patientId)
    .single();

  if (!patientProfile) notFound();

  // Fetch patient medical info (admin client for cross-user reads)
  const { data: patientMedical } = await adminDb
    .from("patient_profiles")
    .select(
      "date_of_birth, blood_type, allergies, medications, medical_history, emergency_contact_name, emergency_contact_phone",
    )
    .eq("id", patientId)
    .single();

  // Fetch appointments for this patient with this doctor
  const { data: appointments } = await adminDb
    .from("appointments")
    .select("id, scheduled_at, status, urgency, chief_complaint")
    .eq("doctor_id", user.id)
    .eq("patient_id", patientId)
    .order("scheduled_at", { ascending: false });

  // Fetch triage records
  const { data: triageRecords } = await adminDb
    .from("triage_records")
    .select(
      "id, chief_complaint, ai_summary, urgency_assessment, created_at, appointment_id",
    )
    .eq("doctor_id", user.id)
    .eq("patient_id", patientId)
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Back navigation */}
      <Button
        variant="ghost"
        size="sm"
        asChild
        className="text-muted-foreground hover:text-[--color-dark] -ml-2"
      >
        <Link href="/doctor/patients">
          <ArrowLeft className="size-4" />
          Back to Patients
        </Link>
      </Button>

      {/* Patient Header */}
      <div className="flex items-start gap-5">
        <Avatar className="size-16 ring-2 ring-border/50 shadow-sm">
          <AvatarFallback className="bg-slate-100 text-slate-600 font-bold text-xl">
            {getInitials(patientProfile.full_name)}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1">
          <h1 className="font-heading text-2xl font-bold text-[--color-dark]">
            {patientProfile.full_name}
          </h1>
          <div className="flex flex-wrap gap-2 mt-2">
            {patientMedical?.blood_type && (
              <Badge variant="outline" className="rounded-full text-xs">
                <Heart className="size-3 mr-1 text-red-500" />
                {patientMedical.blood_type}
              </Badge>
            )}
            {patientMedical?.date_of_birth && (
              <Badge variant="outline" className="rounded-full text-xs">
                <User className="size-3 mr-1" />
                DOB: {formatDate(patientMedical.date_of_birth)}
              </Badge>
            )}
            {patientProfile.phone && (
              <Badge variant="outline" className="rounded-full text-xs">
                <Phone className="size-3 mr-1" />
                {patientProfile.phone}
              </Badge>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Medical Info */}
        <Card className="border-border/40 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="font-heading text-base flex items-center gap-2">
              <Pill className="size-4 text-[--color-primary]" />
              Medical Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {patientMedical?.allergies &&
              patientMedical.allergies.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1.5">
                    Allergies
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {patientMedical.allergies.map((a) => (
                      <Badge
                        key={a}
                        variant="outline"
                        className="rounded-full text-xs bg-red-50 text-red-700 border-red-200"
                      >
                        <AlertTriangle className="size-3 mr-1" />
                        {a}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

            {patientMedical?.medications &&
              patientMedical.medications.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1.5">
                    Current Medications
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {patientMedical.medications.map((m) => (
                      <Badge
                        key={m}
                        variant="secondary"
                        className="rounded-full text-xs"
                      >
                        {m}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

            {patientMedical?.medical_history && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">
                  Medical History
                </p>
                <p className="text-sm text-[--color-dark] leading-relaxed">
                  {patientMedical.medical_history}
                </p>
              </div>
            )}

            {!patientMedical && (
              <p className="text-sm text-muted-foreground text-center py-4">
                No medical information available
              </p>
            )}
          </CardContent>
        </Card>

        {/* AI Triage Summary */}
        <Card className="border-border/40 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="font-heading text-base flex items-center gap-2">
              <FileText className="size-4 text-violet-600" />
              AI Triage Summaries
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!triageRecords || triageRecords.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No triage records yet
              </p>
            ) : (
              <div className="space-y-3">
                {triageRecords.map((record) => {
                  const urgency =
                    urgencyConfig[record.urgency_assessment ?? "routine"];
                  return (
                    <div
                      key={record.id}
                      className="rounded-xl border border-border/40 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-muted-foreground">
                          {formatDate(record.created_at ?? "")}
                        </p>
                        <Badge
                          variant="outline"
                          className={`text-[10px] rounded-full px-2 py-0.5 ${urgency.bg} ${urgency.text} ${urgency.border}`}
                        >
                          {urgency.label}
                        </Badge>
                      </div>
                      {record.chief_complaint && (
                        <p className="text-sm font-medium text-[--color-dark]">
                          {record.chief_complaint}
                        </p>
                      )}
                      {record.ai_summary && (
                        <p className="text-xs text-muted-foreground line-clamp-4 leading-relaxed">
                          {record.ai_summary}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Appointment History */}
      <Card className="border-border/40 shadow-sm bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="font-heading text-base flex items-center gap-2">
            <CalendarDays className="size-4 text-[--color-primary]" />
            Appointment History
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!appointments || appointments.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No appointments found
            </p>
          ) : (
            <div className="space-y-2">
              {appointments.map((apt) => {
                const urgency = urgencyConfig[apt.urgency ?? "routine"];
                return (
                  <Link
                    key={apt.id}
                    href={`/doctor/patients/${patientId}/${apt.id}`}
                    className="flex items-center gap-3 rounded-lg border border-border/40 p-3 hover:bg-slate-50/50 hover:border-[--color-primary]/20 transition-all group"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <CalendarDays className="size-3.5 text-muted-foreground" />
                        <span className="text-sm text-[--color-dark]">
                          {formatDate(apt.scheduled_at)}
                        </span>
                        <Clock className="size-3.5 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground">
                          {formatTime(apt.scheduled_at)}
                        </span>
                      </div>
                      {apt.chief_complaint && (
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {apt.chief_complaint}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant="outline"
                      className={`text-[10px] rounded-full px-2 py-0.5 ${urgency.bg} ${urgency.text} ${urgency.border}`}
                    >
                      {urgency.label}
                    </Badge>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground group-hover:text-[--color-primary] transition-colors shrink-0">
                      <MessageSquare className="size-3.5" />
                      <ArrowRight className="size-3.5" />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
