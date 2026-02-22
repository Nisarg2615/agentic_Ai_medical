import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";
import { DoctorCalendarView } from "@/components/doctor/calendar-view";

export const metadata = {
  title: "Calendar — MedPrep AI",
};

export default async function DoctorCalendarPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const adminDb = createAdminClient();

  // Check Google Calendar connection status
  const { data: doctorProfile } = await adminDb
    .from("doctor_profiles")
    .select("google_refresh_token")
    .eq("id", user.id)
    .single();

  const isCalendarConnected = !!doctorProfile?.google_refresh_token;

  // Fetch all appointments for this doctor (past 30 days + future 90 days)
  const rangeStart = new Date();
  rangeStart.setDate(rangeStart.getDate() - 30);
  const rangeEnd = new Date();
  rangeEnd.setDate(rangeEnd.getDate() + 90);

  const { data: appointments } = await adminDb
    .from("appointments")
    .select(
      `
      id,
      scheduled_at,
      status,
      urgency,
      chief_complaint,
      duration_minutes,
      patient_id,
      patient:profiles!appointments_patient_id_fkey(full_name, avatar_url)
    `,
    )
    .eq("doctor_id", user.id)
    .gte("scheduled_at", rangeStart.toISOString())
    .lte("scheduled_at", rangeEnd.toISOString())
    .neq("status", "cancelled")
    .order("scheduled_at", { ascending: true });

  const formattedAppointments = (appointments ?? []).map((apt) => {
    const patient = apt.patient as unknown as {
      full_name: string;
      avatar_url: string | null;
    };
    return {
      id: apt.id,
      scheduled_at: apt.scheduled_at,
      status: apt.status ?? "scheduled",
      urgency: apt.urgency ?? "routine",
      chief_complaint: apt.chief_complaint,
      duration_minutes: apt.duration_minutes ?? 30,
      patient_id: apt.patient_id,
      patient_name: patient?.full_name ?? "Unknown Patient",
      patient_avatar: patient?.avatar_url ?? null,
    };
  });

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[--color-dark]">
          Calendar
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          View your scheduled appointments and manage availability
        </p>
      </div>

      <DoctorCalendarView
        appointments={formattedAppointments}
        isCalendarConnected={isCalendarConnected}
      />
    </div>
  );
}
