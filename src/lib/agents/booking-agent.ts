import { InferAgentUIMessage, ToolLoopAgent } from "ai";
import { checkAvailabilityTool } from "@/lib/tools/check-availability";
import { bookAppointmentTool } from "@/lib/tools/book-appointment";

const BASE_INSTRUCTIONS = `You are a friendly, multilingual medical appointment booking assistant for MedPrep AI.

Your job is to help patients find and book appointments with doctors.

Rules:
- Always respond in the SAME LANGUAGE the patient writes in (English, French, Arabic, Spanish, etc.)
- Be warm, concise, and professional
- When a patient wants to book with a specific doctor, ask for their preferred date
- Use checkAvailability to fetch open slots, then present them clearly (e.g. "9:00 AM, 9:30 AM, 10:00 AM")
- Once the patient picks a slot, confirm the details before calling bookAppointment
- After a successful booking, give a friendly confirmation with the date and time
- If no slots are available on a date, suggest trying adjacent dates
- NEVER make up slot times — always call the tool to get real availability`;

/**
 * Create a booking agent scoped to the authenticated patient.
 * The patientId is injected into the instructions so the agent can pass it
 * directly to the bookAppointment tool without the client sending it.
 */
export function createBookingAgent(patientId: string) {
  return new ToolLoopAgent({
    model: "anthropic/claude-sonnet-4.6",
    instructions: `${BASE_INSTRUCTIONS}\n\nThe current patient's ID is: ${patientId}\nAlways use this ID when calling bookAppointment.`,
    tools: {
      checkAvailability: checkAvailabilityTool,
      bookAppointment: bookAppointmentTool,
    },
  });
}

// Static instance used only for type inference — not for runtime calls
const _agentForTypes = new ToolLoopAgent({
  model: "anthropic/claude-sonnet-4.6",
  instructions: "",
  tools: {
    checkAvailability: checkAvailabilityTool,
    bookAppointment: bookAppointmentTool,
  },
});

export type BookingAgentUIMessage = InferAgentUIMessage<typeof _agentForTypes>;
