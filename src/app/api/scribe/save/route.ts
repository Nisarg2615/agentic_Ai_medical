import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * POST /api/scribe/save
 *
 * Fallback endpoint to save the scribe transcript from the frontend.
 * The Python scribe agent saves directly to Supabase, but if the agent
 * crashes or disconnects, the frontend can flush its local buffer here.
 *
 * Body: { appointmentId: string, transcript: TranscriptEntry[] }
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body?.appointmentId || !Array.isArray(body?.transcript)) {
    return NextResponse.json(
      { error: "appointmentId and transcript[] are required" },
      { status: 400 },
    );
  }

  const { appointmentId, transcript } = body as {
    appointmentId: string;
    transcript: Array<{
      speaker: string;
      label: string;
      text: string;
      timestamp: number;
      is_final: boolean;
    }>;
  };

  // Verify the doctor owns this appointment
  const adminDb = createAdminClient();
  const { data: appointment } = await adminDb
    .from("appointments")
    .select("id, doctor_id")
    .eq("id", appointmentId)
    .eq("doctor_id", user.id)
    .single();

  if (!appointment) {
    return NextResponse.json(
      { error: "Appointment not found or access denied" },
      { status: 404 },
    );
  }

  // Save the transcript (only if not already saved by the agent)
  const { data: existing } = await adminDb
    .from("appointments")
    .select("consultation_transcript")
    .eq("id", appointmentId)
    .single();

  if (existing?.consultation_transcript) {
    // Agent already saved — don't overwrite
    return NextResponse.json({ status: "already_saved" });
  }

  const { error } = await adminDb
    .from("appointments")
    .update({ consultation_transcript: transcript as unknown as null })
    .eq("id", appointmentId);

  if (error) {
    return NextResponse.json(
      { error: "Failed to save transcript", detail: error.message },
      { status: 500 },
    );
  }

  return NextResponse.json({ status: "saved", count: transcript.length });
}
