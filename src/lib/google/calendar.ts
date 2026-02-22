import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

interface TimeSlot {
  start: string;
  end: string;
}

/**
 * Exchange a Google OAuth refresh token for a fresh access token.
 */
async function getAccessToken(refreshToken: string): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to refresh Google token: ${err}`);
  }

  const data = await res.json();
  return data.access_token as string;
}

/**
 * Fetch free 30-minute slots for a doctor on a given date.
 * Returns an array of { start, end } ISO strings.
 */
export async function getFreeBusySlots(
  doctorId: string,
  date: string, // ISO date string e.g. "2026-02-21"
): Promise<TimeSlot[]> {
  // Fetch doctor's Google credentials from DB
  const { data: dp, error } = await supabaseAdmin
    .from("doctor_profiles")
    .select("google_refresh_token, google_calendar_id")
    .eq("id", doctorId)
    .single();

  if (error || !dp) throw new Error("Doctor profile not found");
  if (!dp.google_refresh_token)
    throw new Error("Doctor has not connected Google Calendar");

  const calendarId = dp.google_calendar_id ?? "primary";
  const accessToken = await getAccessToken(dp.google_refresh_token);

  // Build timeMin / timeMax for the date (business hours 08:00–18:00 IST = UTC+5:30)
  const timeMin = new Date(`${date}T08:00:00+05:30`).toISOString();
  const timeMax = new Date(`${date}T18:00:00+05:30`).toISOString();

  const fbRes = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      timeMin,
      timeMax,
      items: [{ id: calendarId }],
    }),
  });

  if (!fbRes.ok) {
    const err = await fbRes.text();
    throw new Error(`Google freebusy API error: ${err}`);
  }

  const fbData = await fbRes.json();
  const busy: Array<{ start: string; end: string }> =
    fbData.calendars?.[calendarId]?.busy ?? [];

  // Helper to format a Date as an ISO string with IST offset (+05:30)
  const toISTISOString = (d: Date): string => {
    const istOffset = 5 * 60 + 30; // minutes
    const local = new Date(d.getTime() + istOffset * 60 * 1000);
    return local.toISOString().replace("Z", "+05:30");
  };

  // Generate all 30-minute slots within business hours (IST)
  const slots: TimeSlot[] = [];
  const slotDuration = 30 * 60 * 1000; // ms
  let cursor = new Date(`${date}T08:00:00+05:30`).getTime();
  const end = new Date(`${date}T18:00:00+05:30`).getTime();

  while (cursor + slotDuration <= end) {
    const slotStart = new Date(cursor);
    const slotEnd = new Date(cursor + slotDuration);

    const isBusy = busy.some((b) => {
      const bStart = new Date(b.start).getTime();
      const bEnd = new Date(b.end).getTime();
      return slotStart.getTime() < bEnd && slotEnd.getTime() > bStart;
    });

    if (!isBusy) {
      slots.push({
        start: toISTISOString(slotStart),
        end: toISTISOString(slotEnd),
      });
    }

    cursor += slotDuration;
  }

  return slots;
}

/**
 * Create a Google Calendar event and insert an appointments row.
 * Returns the new appointment ID and Google event ID.
 */
export async function createCalendarEvent(
  doctorId: string,
  patientId: string,
  slotStart: string,
  slotEnd: string,
): Promise<{ appointmentId: string; googleEventId: string }> {
  const { data: dp, error: dpError } = await supabaseAdmin
    .from("doctor_profiles")
    .select("google_refresh_token, google_calendar_id")
    .eq("id", doctorId)
    .single();

  if (dpError || !dp) throw new Error("Doctor profile not found");
  if (!dp.google_refresh_token)
    throw new Error("Doctor has not connected Google Calendar");

  // Fetch names for the calendar event title
  const { data: patientProfile } = await supabaseAdmin
    .from("profiles")
    .select("full_name")
    .eq("id", patientId)
    .single();

  const { data: doctorProfile } = await supabaseAdmin
    .from("profiles")
    .select("full_name")
    .eq("id", doctorId)
    .single();

  const calendarId = dp.google_calendar_id ?? "primary";
  const accessToken = await getAccessToken(dp.google_refresh_token);

  const eventRes = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: `MedPrep: ${patientProfile?.full_name ?? "Patient"} with Dr. ${doctorProfile?.full_name ?? "Doctor"}`,
        start: { dateTime: slotStart },
        end: { dateTime: slotEnd },
        description: "Pre-consultation appointment booked via MedPrep AI",
      }),
    },
  );

  if (!eventRes.ok) {
    const err = await eventRes.text();
    throw new Error(`Failed to create Google Calendar event: ${err}`);
  }

  const event = await eventRes.json();
  const googleEventId = event.id as string;

  // Insert into appointments table
  const durationMs =
    new Date(slotEnd).getTime() - new Date(slotStart).getTime();
  const durationMinutes = durationMs / 60000;

  const { data: appointment, error: apptError } = await supabaseAdmin
    .from("appointments")
    .insert({
      patient_id: patientId,
      doctor_id: doctorId,
      scheduled_at: slotStart,
      duration_minutes: durationMinutes,
      google_event_id: googleEventId,
      status: "scheduled",
    })
    .select("id")
    .single();

  if (apptError || !appointment) {
    throw new Error(`Failed to create appointment: ${apptError?.message}`);
  }

  return { appointmentId: appointment.id as string, googleEventId };
}
