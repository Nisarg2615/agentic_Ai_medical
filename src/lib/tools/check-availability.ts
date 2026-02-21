import { tool } from "ai";
import { z } from "zod";
import { getFreeBusySlots } from "@/lib/google/calendar";

export const checkAvailabilityTool = tool({
  description:
    "Check available appointment slots for a doctor on a specific date. " +
    "Returns a list of free 30-minute time slots. Use this when the patient asks about availability or wants to see open times.",
  inputSchema: z.object({
    doctorId: z
      .string()
      .describe("The UUID of the doctor to check availability for"),
    date: z
      .string()
      .describe(
        "The date to check in YYYY-MM-DD format (e.g. '2026-02-25'). If the patient says 'tomorrow', calculate the actual date.",
      ),
  }),
  execute: async ({ doctorId, date }) => {
    try {
      const slots = await getFreeBusySlots(doctorId, date);
      if (slots.length === 0) {
        return {
          success: true,
          slots: [],
          message: `No available slots on ${date}. Try a different date.`,
        };
      }
      return {
        success: true,
        slots,
        message: `Found ${slots.length} available slot${slots.length === 1 ? "" : "s"} on ${date}.`,
      };
    } catch (err) {
      return {
        success: false,
        slots: [],
        message:
          err instanceof Error ? err.message : "Failed to fetch availability.",
      };
    }
  },
});

export type CheckAvailabilityResult = {
  success: boolean;
  slots: Array<{ start: string; end: string }>;
  message: string;
};
