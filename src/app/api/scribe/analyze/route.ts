import { convertToModelMessages, streamText, UIMessage } from "ai";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 120;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const body = await request.json();
  const messages: UIMessage[] = body.messages ?? [];
  const appointmentId: string | undefined = body.appointmentId;

  if (!appointmentId) {
    return new Response(
      JSON.stringify({ error: "appointmentId is required" }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  // Verify the doctor owns this appointment
  const adminDb = createAdminClient();
  const { data: appointment } = await adminDb
    .from("appointments")
    .select("id, doctor_id, patient_id, chief_complaint, scheduled_at")
    .eq("id", appointmentId)
    .eq("doctor_id", user.id)
    .single();

  if (!appointment) {
    return new Response(JSON.stringify({ error: "Appointment not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Get triage record for additional context
  const { data: triageRecord } = await adminDb
    .from("triage_records")
    .select("chief_complaint, ai_summary, urgency_assessment")
    .eq("appointment_id", appointmentId)
    .maybeSingle();

  const triageContext = triageRecord
    ? `\n\nPre-consultation triage:\n- Chief Complaint: ${triageRecord.chief_complaint ?? "N/A"}\n- Urgency: ${triageRecord.urgency_assessment ?? "N/A"}\n- AI Triage Summary: ${triageRecord.ai_summary ?? "N/A"}`
    : "";

  const result = streamText({
    model: "openai/gpt-4o-mini",
    system: `You are a clinical decision support AI assisting a doctor. You have been provided the transcript of a doctor-patient consultation. Your task is to generate a structured clinical analysis.

Chief Complaint: ${appointment.chief_complaint ?? "Not specified"}${triageContext}

Produce a structured clinical note with the following sections using markdown:

## ICD-10 Code Mappings
List the most relevant ICD-10 codes based on the consultation. For each:
- **Code** — Description — brief justification from the conversation

## Differential Diagnoses
List the top 2–4 differential diagnoses in order of likelihood, with a one-line rationale for each.

## Suggested Investigations
Recommend relevant investigations (lab tests, imaging, etc.) based on the clinical picture.

## Treatment Plan
Suggested treatments, procedures, or interventions with brief rationale.

## Medications
Suggested medications with:
- Drug name (generic)
- Indication
- Standard adult dose / route (flag if paediatric or renal adjustment needed)

## Red Flags / Follow-up
Any warning signs to monitor, urgent actions required, or recommended follow-up timeline.

Rules:
- Be concise, clinically precise, and evidence-based
- Only reference findings actually mentioned or implied in the transcript
- This is a decision support tool — always note that the physician should exercise independent clinical judgement
- Format cleanly for a busy clinician`,
    messages: await convertToModelMessages(messages),
    onFinish: async ({ text }) => {
      // Save the analysis back to the appointment record
      await adminDb
        .from("appointments")
        .update({ consultation_analysis: text })
        .eq("id", appointmentId);
    },
  });

  return result.toUIMessageStreamResponse();
}
