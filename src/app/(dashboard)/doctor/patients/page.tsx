import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Search, Clock, ArrowRight, FileText } from "lucide-react";

export const metadata = {
  title: "Patients — MedPrep AI",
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
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const urgencyConfig: Record<
  string,
  { label: string; dot: string; bg: string; text: string; border: string }
> = {
  routine: {
    label: "Routine",
    dot: "bg-emerald-500",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-200",
  },
  urgent: {
    label: "Urgent",
    dot: "bg-amber-500",
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200",
  },
  emergency: {
    label: "Emergency",
    dot: "bg-red-500",
    bg: "bg-red-50",
    text: "text-red-700",
    border: "border-red-200",
  },
};

export default async function DoctorPatientsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Get all appointments for this doctor, unique patients
  const adminDb = createAdminClient();
  const { data: appointments } = await adminDb
    .from("appointments")
    .select(
      `
      id,
      scheduled_at,
      status,
      urgency,
      chief_complaint,
      patient_id,
      patient:profiles!appointments_patient_id_fkey(full_name, avatar_url)
    `,
    )
    .eq("doctor_id", user.id)
    .order("scheduled_at", { ascending: false });

  // Dedupe patients, keep most recent appointment
  const patientMap = new Map<
    string,
    {
      patient_id: string;
      full_name: string;
      avatar_url: string | null;
      latest_appointment: string;
      urgency: string;
      chief_complaint: string | null;
      status: string;
    }
  >();

  appointments?.forEach((apt) => {
    const patient = apt.patient as unknown as {
      full_name: string;
      avatar_url: string | null;
    };
    if (!patientMap.has(apt.patient_id)) {
      patientMap.set(apt.patient_id, {
        patient_id: apt.patient_id,
        full_name: patient?.full_name ?? "Unknown",
        avatar_url: patient?.avatar_url ?? null,
        latest_appointment: apt.scheduled_at,
        urgency: apt.urgency ?? "routine",
        chief_complaint: apt.chief_complaint,
        status: apt.status ?? "scheduled",
      });
    }
  });

  const patients = Array.from(patientMap.values());

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[--color-dark]">
          Patients
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          All patients who have had appointments with you
        </p>
      </div>

      {patients.length === 0 ? (
        <Card className="border-dashed border-2 border-border/60 bg-muted/30">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-sm text-muted-foreground">
              No patients yet. They will appear here once appointments are
              booked.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {patients.map((p) => {
            const urgency = urgencyConfig[p.urgency ?? "routine"];

            return (
              <Link
                key={p.patient_id}
                href={`/doctor/patients/${p.patient_id}`}
                className="block group"
              >
                <Card className="border-border/40 shadow-sm hover:shadow-md transition-all duration-200 bg-white group-hover:border-[--color-primary]/20">
                  <CardContent className="flex items-center gap-4 p-4">
                    <Avatar className="size-11 ring-2 ring-border/50 shrink-0">
                      <AvatarFallback className="bg-slate-100 text-slate-600 font-semibold text-sm">
                        {getInitials(p.full_name)}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-sm text-[--color-dark] truncate">
                          {p.full_name}
                        </p>
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-medium rounded-full px-2 py-0.5 ${urgency.bg} ${urgency.text} ${urgency.border}`}
                        >
                          {urgency.label}
                        </Badge>
                      </div>
                      {p.chief_complaint && (
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {p.chief_complaint}
                        </p>
                      )}
                      <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                        <Clock className="size-3" />
                        <span>
                          Last visit: {formatDate(p.latest_appointment)}
                        </span>
                      </div>
                    </div>

                    <ArrowRight className="size-4 text-muted-foreground group-hover:text-[--color-primary] transition-colors shrink-0" />
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
