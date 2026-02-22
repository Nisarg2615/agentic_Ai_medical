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
  Users,
  CalendarDays,
  Clock,
  ArrowRight,
  Activity,
  AlertTriangle,
  CheckCircle2,
  FileText,
  TrendingUp,
} from "lucide-react";

export const metadata = {
  title: "Doctor Dashboard — MedPrep AI",
};

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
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
  {
    label: string;
    dot: string;
    bg: string;
    text: string;
    border: string;
    icon: string;
  }
> = {
  routine: {
    label: "Routine",
    dot: "bg-emerald-500",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-200",
    icon: "🟢",
  },
  urgent: {
    label: "Urgent",
    dot: "bg-amber-500",
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200",
    icon: "🟡",
  },
  emergency: {
    label: "Emergency",
    dot: "bg-red-500",
    bg: "bg-red-50",
    text: "text-red-700",
    border: "border-red-200",
    icon: "🔴",
  },
};

function formatStatus(status: string) {
  return status.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

export default async function DoctorHomePage() {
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

  // Today's appointments (patient queue) — use admin client for cross-user profile reads
  const adminDb = createAdminClient();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const { data: todayAppointments } = await adminDb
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
    .gte("scheduled_at", todayStart.toISOString())
    .lte("scheduled_at", todayEnd.toISOString())
    .order("scheduled_at", { ascending: true });

  // Stats
  const { count: totalPatients } = await adminDb
    .from("appointments")
    .select("patient_id", { count: "exact", head: true })
    .eq("doctor_id", user.id);

  const { count: completedToday } = await adminDb
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("doctor_id", user.id)
    .eq("status", "completed")
    .gte("scheduled_at", todayStart.toISOString())
    .lte("scheduled_at", todayEnd.toISOString());

  const { count: triageReady } = await adminDb
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("doctor_id", user.id)
    .eq("status", "triage_complete");

  const firstName = profile?.full_name?.split(" ")[0] ?? "Doctor";
  const queue = todayAppointments ?? [];

  // Sort: emergency first, then urgent, then routine
  const urgencyOrder = { emergency: 0, urgent: 1, routine: 2 };
  const sortedQueue = [...queue].sort(
    (a, b) =>
      (urgencyOrder[(a.urgency as keyof typeof urgencyOrder) ?? "routine"] ??
        2) -
      (urgencyOrder[(b.urgency as keyof typeof urgencyOrder) ?? "routine"] ??
        2),
  );

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Greeting */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 p-8 text-white shadow-xl">
        {/* Decorative elements */}
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-0 right-0 h-56 w-56 rounded-full bg-[--color-primary] blur-3xl" />
          <div className="absolute bottom-0 left-1/4 h-32 w-32 rounded-full bg-[--color-accent] blur-3xl" />
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-2">
            <Activity className="size-5 text-[--color-accent]" />
            <span className="text-sm font-medium text-white/60">
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </span>
          </div>
          <h1 className="font-heading text-3xl font-bold tracking-tight mb-1">
            Welcome back, Dr. {firstName}
          </h1>
          <p className="text-white/50 text-base">
            {queue.length === 0
              ? "No appointments scheduled for today."
              : `You have ${queue.length} patient${queue.length !== 1 ? "s" : ""} in today's queue.`}
          </p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="border-border/40 shadow-sm bg-white">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-[--color-primary]/10">
                <CalendarDays className="size-5 text-[--color-primary]" />
              </div>
              <div>
                <p className="text-2xl font-bold font-heading text-[--color-dark]">
                  {queue.length}
                </p>
                <p className="text-[11px] text-muted-foreground font-medium">
                  Today
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/40 shadow-sm bg-white">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-50">
                <CheckCircle2 className="size-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-2xl font-bold font-heading text-[--color-dark]">
                  {completedToday ?? 0}
                </p>
                <p className="text-[11px] text-muted-foreground font-medium">
                  Completed
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/40 shadow-sm bg-white">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-violet-50">
                <FileText className="size-5 text-violet-600" />
              </div>
              <div>
                <p className="text-2xl font-bold font-heading text-[--color-dark]">
                  {triageReady ?? 0}
                </p>
                <p className="text-[11px] text-muted-foreground font-medium">
                  Triage Ready
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/40 shadow-sm bg-white">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-sky-50">
                <Users className="size-5 text-sky-600" />
              </div>
              <div>
                <p className="text-2xl font-bold font-heading text-[--color-dark]">
                  {totalPatients ?? 0}
                </p>
                <p className="text-[11px] text-muted-foreground font-medium">
                  Total Patients
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Patient Queue */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-heading text-xl font-bold text-[--color-dark]">
              Today&apos;s Patient Queue
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Sorted by urgency level
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="text-[--color-primary] hover:text-[--color-primary] hover:bg-[--color-primary]/5"
          >
            <Link href="/doctor/patients">
              All Patients
              <ArrowRight className="ml-1 size-3.5" />
            </Link>
          </Button>
        </div>

        {sortedQueue.length === 0 ? (
          <Card className="border-dashed border-2 border-border/60 bg-muted/30">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-slate-100 mb-4">
                <Users className="size-7 text-slate-400" />
              </div>
              <h3 className="font-heading font-semibold text-[--color-dark] mb-1">
                No patients today
              </h3>
              <p className="text-sm text-muted-foreground max-w-sm">
                Your schedule is clear for today. Check your calendar for
                upcoming appointments.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {sortedQueue.map((apt) => {
              const patient = apt.patient as unknown as {
                full_name: string;
                avatar_url: string | null;
              };
              const urgency = urgencyConfig[apt.urgency ?? "routine"];

              return (
                <Link
                  key={apt.id}
                  href={`/doctor/patients/${apt.patient_id}/${apt.id}`}
                  className="block group"
                >
                  <Card className="border-border/40 shadow-sm hover:shadow-md transition-all duration-200 bg-white group-hover:border-[--color-primary]/20">
                    <CardContent className="flex items-center gap-4 p-4">
                      {/* Urgency indicator */}
                      <div className="flex flex-col items-center gap-1 shrink-0">
                        <div
                          className={`size-3 rounded-full ${urgency.dot} ring-4 ring-offset-1 ${
                            apt.urgency === "emergency"
                              ? "ring-red-100 animate-pulse"
                              : apt.urgency === "urgent"
                                ? "ring-amber-100"
                                : "ring-emerald-100"
                          }`}
                        />
                      </div>

                      <Avatar className="size-11 ring-2 ring-border/50 shrink-0">
                        <AvatarFallback className="bg-slate-100 text-slate-600 font-semibold text-sm">
                          {getInitials(patient?.full_name ?? "P")}
                        </AvatarFallback>
                      </Avatar>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-sm text-[--color-dark] truncate">
                            {patient?.full_name ?? "Unknown Patient"}
                          </p>
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-medium rounded-full px-2 py-0.5 ${urgency.bg} ${urgency.text} ${urgency.border}`}
                          >
                            {urgency.label}
                          </Badge>
                        </div>
                        {apt.chief_complaint && (
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">
                            {apt.chief_complaint}
                          </p>
                        )}
                        <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                          <Clock className="size-3" />
                          <span>{formatTime(apt.scheduled_at)}</span>
                          <span className="text-border">•</span>
                          <span className="capitalize">
                            {formatStatus(apt.status ?? "scheduled")}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        {apt.status === "triage_complete" && (
                          <Badge className="bg-[--color-primary]/10 text-[--color-primary] hover:bg-[--color-primary]/15 rounded-full text-xs font-medium border-0">
                            <FileText className="size-3 mr-1" />
                            Summary Ready
                          </Badge>
                        )}
                        <ArrowRight className="size-4 text-muted-foreground group-hover:text-[--color-primary] transition-colors" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
