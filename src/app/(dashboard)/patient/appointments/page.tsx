import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CalendarDays, Clock, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export const metadata = {
  title: "My Appointments — MedPrep AI",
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

export default async function PatientAppointmentsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Use admin client to bypass RLS for cross-user profile reads
  const adminDb = createAdminClient();
  const { data: appointments } = await adminDb
    .from("appointments")
    .select(
      `
      id,
      scheduled_at,
      status,
      urgency,
      duration_minutes,
      doctor_id,
      doctor:profiles!appointments_doctor_id_fkey(full_name, avatar_url)
    `,
    )
    .eq("patient_id", user.id)
    .order("scheduled_at", { ascending: false });

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[--color-dark]">
          My Appointments
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Your appointment history and upcoming visits
        </p>
      </div>

      {!appointments || appointments.length === 0 ? (
        <Card className="border-dashed border-2 border-border/60 bg-muted/30">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-[--color-primary]/8 mb-4">
              <CalendarDays className="size-7 text-[--color-primary]" />
            </div>
            <h3 className="font-heading font-semibold text-[--color-dark] mb-1">
              No appointments yet
            </h3>
            <p className="text-sm text-muted-foreground max-w-sm mb-5">
              Find a doctor and book your first appointment.
            </p>
            <Button
              asChild
              className="rounded-xl shadow-md shadow-[--color-primary]/20"
            >
              <Link href="/patient/doctors">Find a Doctor</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {appointments.map((apt) => {
            const doctor = apt.doctor as unknown as {
              full_name: string;
              avatar_url: string | null;
            };

            return (
              <Link
                key={apt.id}
                href={`/patient/appointments/${apt.id}`}
                className="block group"
              >
                <Card className="border-border/40 shadow-sm bg-white transition-all duration-200 group-hover:shadow-md group-hover:border-[--color-primary]/20">
                  <CardContent className="flex items-center gap-4 p-4">
                    <Avatar className="size-11 ring-2 ring-[--color-primary]/10 shrink-0">
                      <AvatarFallback className="bg-gradient-to-br from-[--color-primary]/15 to-[--color-secondary]/10 text-[--color-primary] font-semibold text-sm">
                        {getInitials(doctor?.full_name ?? "Dr")}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-[--color-dark] truncate">
                        Dr. {doctor?.full_name ?? "Unknown"}
                      </p>
                      <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                        <CalendarDays className="size-3.5" />
                        <span>{formatDate(apt.scheduled_at)}</span>
                        <span className="text-border">•</span>
                        <Clock className="size-3.5" />
                        <span>{formatTime(apt.scheduled_at)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-medium rounded-full px-2 py-0.5 ${
                          statusStyles[apt.status ?? "scheduled"]
                        }`}
                      >
                        {formatStatus(apt.status ?? "scheduled")}
                      </Badge>

                      {(apt.status === "scheduled" ||
                        apt.status === "triage_in_progress") && (
                        <Badge
                          variant="outline"
                          className="text-[10px] font-medium rounded-full px-2 py-0.5 bg-[--color-primary]/5 text-[--color-primary] border-[--color-primary]/20"
                        >
                          Prepare
                        </Badge>
                      )}

                      <ChevronRight className="size-4 text-muted-foreground/40 group-hover:text-[--color-primary] transition-colors" />
                    </div>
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
