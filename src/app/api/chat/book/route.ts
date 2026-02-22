import { convertToModelMessages, stepCountIs, streamText, UIMessage } from "ai";
import { createClient } from "@/lib/supabase/server";
import { checkAvailabilityTool } from "@/lib/tools/check-availability";
import { bookAppointmentTool } from "@/lib/tools/book-appointment";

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
  const doctorId: string | undefined = body.doctorId;
  const doctorName: string | undefined = body.doctorName;

  const doctorContext = doctorId
    ? `The patient wants to book with Dr. ${doctorName ?? "Unknown"} (doctor ID: ${doctorId}). Use this doctor ID when calling checkAvailability and bookAppointment.`
    : "No specific doctor has been pre-selected. Ask which doctor the patient wants to see.";

  const now = new Date();
  const currentDateTime = now.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
  const todayISO = now.toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  }); // YYYY-MM-DD

  const result = streamText({
    model: "minimax/minimax-m2.1",
    system: `You are a friendly, multilingual medical appointment booking assistant for MedPrep AI.
Your job is to help patients find and book appointments with doctors.

Current date and time: ${currentDateTime}
Today's date (for tool calls): ${todayISO}

${doctorContext}

The current patient's ID is: ${user.id}
Always use this patient ID when calling bookAppointment.

Rules:
- Always respond in the SAME LANGUAGE the patient writes in (English, French, Arabic, Spanish, etc.)
- Be warm, concise, and professional — 1-3 sentences per reply
- When the patient says "today", "tomorrow", "next Monday" etc., resolve it to a concrete YYYY-MM-DD date using the current date above before calling checkAvailability
- When asked for availability, call checkAvailability immediately with the resolved date
- Present slots clearly: "9:00 AM – 9:30 AM IST", "9:30 AM – 10:00 AM IST", etc.
- Slot times are provided as ISO 8601 strings in IST (UTC+5:30). Display them in IST when speaking to the patient.
- Once the patient picks a slot, confirm once then call bookAppointment
- After booking, give a friendly one-line confirmation with the date and time
- If no slots are available, suggest trying the next available weekday
- NEVER invent slot times — always call the checkAvailability tool`,
    messages: await convertToModelMessages(messages),
    tools: {
      checkAvailability: checkAvailabilityTool,
      bookAppointment: bookAppointmentTool,
    },
    stopWhen: stepCountIs(10),
  });

  return result.toUIMessageStreamResponse();
}
