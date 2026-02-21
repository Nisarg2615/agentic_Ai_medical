import { tool } from "ai";
import { z } from "zod";
import { createCalendarEvent } from "@/lib/google/calendar";

export const bookAppointmentTool = tool({
  description:
    "Book an appointment for the patient with the specified doctor at the chosen time slot. " +
    "Call this ONLY after the patient has confirmed the exact slot they want. " +
    "Creates a Google Calendar event and records the appointment in the database.",
  inputSchema: z.object({
    doctorId: z.string().describe("The UUID of the doctor"),
    patientId: z.string().describe("The UUID of the patient"),
    slotStart: z
      .string()
      .describe("The appointment start time as an ISO 8601 datetime string"),
    slotEnd: z
      .string()
      .describe("The appointment end time as an ISO 8601 datetime string"),
  }),
  execute: async ({ doctorId, patientId, slotStart, slotEnd }) => {
    try {
      const { appointmentId, googleEventId } = await createCalendarEvent(
        doctorId,
        patientId,
        slotStart,
        slotEnd,
      );
      return {
        success: true,
        appointmentId,
        googleEventId,
        scheduledAt: slotStart,
        message: "Appointment booked successfully!",
      };
    } catch (err) {
      return {
        success: false,
        appointmentId: null,
        googleEventId: null,
        scheduledAt: null,
        message:
          err instanceof Error ? err.message : "Failed to book appointment.",
      };
    }
  },
});
