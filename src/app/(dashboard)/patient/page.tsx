import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Search,
  CalendarDays,
  Clock,
  ArrowRight,
  Sparkles,
  Video,
  ClipboardList,
} from "lucide-react";

export const metadata = {
  title: "Patient Dashboard — MedPrep AI",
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
  });
}

function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

const urgencyStyles: Record<string, string> = {
  routine: "bg-emerald-50 text-emerald-700 border-emerald-200",
  urgent: "bg-amber-50 text-amber-700 border-amber-200",
  emergency: "bg-red-50 text-red-700 border-red-200",
};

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

export default async function PatientHomePage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .single();

  // Fetch upcoming appointments with doctor info (admin client to bypass RLS for cross-user reads)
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
    .gte("scheduled_at", new Date().toISOString())
    .order("scheduled_at", { ascending: true })
    .limit(5);

  const firstName = profile?.full_name?.split(" ")[0] ?? "there";

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Greeting Section */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[--color-primary] via-[--color-secondary] to-[--color-accent] p-8 text-white shadow-xl shadow-[--color-primary]/15">
        {/* Background pattern */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute -top-12 -right-12 h-48 w-48 rounded-full border-[3px] border-white/30" />
          <div className="absolute -bottom-8 -left-8 h-32 w-32 rounded-full border-[3px] border-white/30" />
          <div className="absolute top-1/2 right-1/4 h-20 w-20 rounded-full border-[2px] border-white/20" />
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="size-5 text-white/80" />
            <span className="text-sm font-medium text-white/80">
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </span>
          </div>
          <h1 className="font-heading text-3xl font-bold tracking-tight mb-1">
            Good{" "}
            {new Date().getHours() < 12
              ? "morning"
              : new Date().getHours() < 17
                ? "afternoon"
                : "evening"}
            , {firstName}
          </h1>
          <p className="text-white/75 text-base max-w-lg">
            Your health, simplified. Book appointments, prepare with AI triage,
            and stay on top of your care.
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link href="/patient/doctors" className="group">
          <Card className="relative overflow-hidden border-border/40 shadow-sm hover:shadow-lg hover:border-[--color-primary]/30 transition-all duration-300 group-hover:-translate-y-0.5 bg-white">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[--color-primary] to-[--color-secondary] shadow-md shadow-[--color-primary]/20">
                <Search className="size-5 text-white" />
              </div>
              <div className="min-w-0">
                <p className="font-heading font-semibold text-[--color-dark]">
                  See a Doctor
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Find &amp; book an appointment
                </p>
              </div>
              <ArrowRight className="ml-auto size-4 text-muted-foreground group-hover:text-[--color-primary] transition-colors" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/patient/appointments" className="group">
          <Card className="relative overflow-hidden border-border/40 shadow-sm hover:shadow-lg hover:border-[--color-secondary]/30 transition-all duration-300 group-hover:-translate-y-0.5 bg-white">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[--color-secondary] to-[--color-accent] shadow-md shadow-[--color-secondary]/20">
                <CalendarDays className="size-5 text-white" />
              </div>
              <div className="min-w-0">
                <p className="font-heading font-semibold text-[--color-dark]">
                  Appointments
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  View upcoming &amp; past visits
                </p>
              </div>
              <ArrowRight className="ml-auto size-4 text-muted-foreground group-hover:text-[--color-secondary] transition-colors" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/patient/appointments" className="group">
          <Card className="relative overflow-hidden border-border/40 shadow-sm hover:shadow-lg hover:border-[--color-accent]/40 transition-all duration-300 group-hover:-translate-y-0.5 bg-white">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[--color-accent] to-emerald-400 shadow-md shadow-[--color-accent]/20">
                <ClipboardList className="size-5 text-white" />
              </div>
              <div className="min-w-0">
                <p className="font-heading font-semibold text-[--color-dark]">
                  My Records
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Triage summaries &amp; history
                </p>
              </div>
              <ArrowRight className="ml-auto size-4 text-muted-foreground group-hover:text-[--color-accent] transition-colors" />
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Upcoming Appointments */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-heading text-xl font-bold text-[--color-dark]">
              Upcoming Appointments
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Your next scheduled visits
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="text-[--color-primary] hover:text-[--color-primary] hover:bg-[--color-primary]/5"
          >
            <Link href="/patient/appointments">
              View all
              <ArrowRight className="ml-1 size-3.5" />
            </Link>
          </Button>
        </div>

        {!appointments || appointments.length === 0 ? (
          <Card className="border-dashed border-2 border-border/60 bg-muted/30">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-[--color-primary]/8 mb-4">
                <CalendarDays className="size-7 text-[--color-primary]" />
              </div>
              <h3 className="font-heading font-semibold text-[--color-dark] mb-1">
                No upcoming appointments
              </h3>
              <p className="text-sm text-muted-foreground max-w-sm mb-5">
                Find a doctor and book your first appointment to get started
                with AI-powered pre-consultation.
              </p>
              <Button
                asChild
                className="rounded-xl shadow-md shadow-[--color-primary]/20"
              >
                <Link href="/patient/doctors">
                  <Search className="size-4" />
                  Find a Doctor
                </Link>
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
                <Card
                  key={apt.id}
                  className="border-border/40 shadow-sm hover:shadow-md transition-all duration-200 bg-white"
                >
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

                      {apt.status === "scheduled" && (
                        <Button
                          size="sm"
                          variant="outline"
                          asChild
                          className="rounded-lg border-[--color-primary]/20 text-[--color-primary] hover:bg-[--color-primary]/5 hover:border-[--color-primary]/30 text-xs"
                        >
                          <Link href={`/patient/triage/${apt.id}`}>
                            <Video className="size-3.5" />
                            Start Triage
                          </Link>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
