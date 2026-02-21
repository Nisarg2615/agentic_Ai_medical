import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createTriageToken } from "@/lib/livekit/token";
import { TriageRoom } from "@/components/triage/triage-room";
import { AlertCircle } from "lucide-react";

export const metadata = {
  title: "AI Triage — MedPrep AI",
};

interface Props {
  params: Promise<{ appointmentId: string }>;
}

export default async function TriagePage({ params }: Props) {
  const { appointmentId } = await params;
  const supabase = await createClient();

  // ── Auth check ──────────────────────────────────────────────────────────
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // ── Fetch appointment (validates ownership) ─────────────────────────────
  const { data: appointment, error: apptError } = await supabase
    .from("appointments")
    .select(
      `
      id,
      patient_id,
      doctor_id,
      status,
      scheduled_at,
      doctor:profiles!appointments_doctor_id_fkey ( full_name )
    `,
    )
    .eq("id", appointmentId)
    .eq("patient_id", user.id)
    .single();

  if (apptError || !appointment) {
    notFound();
  }

  // ── Guard: session not available for completed/cancelled appointments ────
  if (
    appointment.status === "completed" ||
    appointment.status === "cancelled"
  ) {
    return (
      <div className="max-w-md mx-auto mt-16 text-center space-y-3">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-muted mx-auto">
          <AlertCircle className="size-6 text-muted-foreground" />
        </div>
        <h2 className="font-heading font-semibold text-[--color-dark]">
          Session unavailable
        </h2>
        <p className="text-sm text-muted-foreground">
          This appointment is{" "}
          <span className="font-medium">{appointment.status}</span> and the
          triage session can no longer be started.
        </p>
      </div>
    );
  }

  // ── Patient display name ────────────────────────────────────────────────
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .single();

  const patientName = profile?.full_name ?? undefined;

  // ── Mark appointment as triage_in_progress ──────────────────────────────
  if (appointment.status === "scheduled") {
    await supabase
      .from("appointments")
      .update({ status: "triage_in_progress" })
      .eq("id", appointmentId);
  }

  // ── Generate LiveKit token server-side ──────────────────────────────────
  let triageToken: Awaited<ReturnType<typeof createTriageToken>> | null = null;
  let tokenError: string | null = null;

  try {
    triageToken = await createTriageToken({
      appointmentId,
      patientId: user.id,
      doctorId: appointment.doctor_id,
      patientName,
    });
  } catch (err) {
    tokenError = err instanceof Error ? err.message : "Failed to start session";
  }

  if (tokenError || !triageToken) {
    return (
      <div className="max-w-md mx-auto mt-16 text-center space-y-3">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-red-50 mx-auto">
          <AlertCircle className="size-6 text-red-500" />
        </div>
        <h2 className="font-heading font-semibold text-[--color-dark]">
          Could not start session
        </h2>
        <p className="text-sm text-muted-foreground">
          {tokenError ??
            "LiveKit is not configured. Check your environment variables."}
        </p>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col">
      <TriageRoom
        token={triageToken.token}
        serverUrl={triageToken.serverUrl}
        roomName={triageToken.roomName}
        appointmentId={appointmentId}
        patientName={patientName}
      />
    </div>
  );
}
