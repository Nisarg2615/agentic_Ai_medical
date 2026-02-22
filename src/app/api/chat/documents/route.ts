import { convertToModelMessages, streamText, UIMessage } from "ai";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { findRelevantChunks } from "@/lib/ai/retrieval";

export const maxDuration = 60;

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
  const patientName: string | undefined = body.patientName;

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

  // Get triage summary if available
  const { data: triageRecord } = await adminDb
    .from("triage_records")
    .select("chief_complaint, ai_summary, urgency_assessment")
    .eq("appointment_id", appointmentId)
    .maybeSingle();

  // Extract the latest user question for RAG retrieval
  const lastUserMessage = [...messages]
    .reverse()
    .find((m) => m.role === "user");
  const query =
    lastUserMessage?.parts
      ?.filter((p): p is { type: "text"; text: string } => p.type === "text")
      .map((p) => p.text)
      .join(" ") ?? "";

  // RAG: find relevant document chunks
  let contextBlock = "";
  if (query) {
    const relevantChunks = await findRelevantChunks(query, appointmentId);
    console.log(
      `[DocChat] RAG returned ${relevantChunks.length} chunks for query: "${query.slice(0, 60)}"`,
    );
    if (relevantChunks.length > 0) {
      contextBlock = relevantChunks
        .map(
          (c, i) =>
            `[Document chunk ${i + 1} — from "${c.fileName}" (similarity: ${c.similarity.toFixed(2)})]:\n${c.content}`,
        )
        .join("\n\n");
    }
  } else {
    console.log("[DocChat] No user query extracted — skipping RAG");
  }

  const triageContext = triageRecord
    ? `\n\nTriage Summary:\n- Chief Complaint: ${triageRecord.chief_complaint ?? "N/A"}\n- Urgency: ${triageRecord.urgency_assessment ?? "N/A"}\n- AI Summary: ${triageRecord.ai_summary ?? "N/A"}`
    : "";

  const now = new Date().toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });

  const result = streamText({
    model: "openai/gpt-4o-mini",
    system: `You are a medical AI assistant for doctors on MedPrep AI. You help doctors review patient information before appointments.

Current date/time: ${now}

Patient: ${patientName ?? "Unknown"}
Appointment: ${new Date(appointment.scheduled_at).toLocaleString()}
Chief Complaint: ${appointment.chief_complaint ?? "Not specified"}
${triageContext}

${
  contextBlock
    ? `RELEVANT PATIENT DOCUMENTS (retrieved from uploaded medical records, prescriptions, lab results via RAG):
${contextBlock}

Use the above document context to answer the doctor's questions accurately. Always cite which document the information came from when possible.`
    : "No patient documents have been uploaded for this appointment yet."
}

Rules:
- You are speaking to a DOCTOR, use professional medical terminology
- Be precise, concise, and evidence-based
- When citing information from documents, mention the source document name
- If asked about something not in the documents or triage, say so clearly
- Do not make up medical information — only reference what is in the provided context
- If there are no documents, let the doctor know and offer to help with what is available (triage data, chief complaint, etc.)
- Keep responses focused and clinical`,
    messages: await convertToModelMessages(messages),
  });

  return result.toUIMessageStreamResponse();
}
