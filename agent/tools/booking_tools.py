"""
Appointment booking tools for the LiveKit voice agent.
These call the Supabase DB + Google Calendar APIs directly (same logic as the
Next.js route at src/lib/tools/ and src/lib/google/calendar.ts).
"""

from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")

import httpx
from supabase import create_client, Client


def _get_supabase() -> Client:
    url = os.environ["SUPABASE_URL"]
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    return create_client(url, key)


async def _get_access_token(refresh_token: str) -> str:
    """Exchange a Google OAuth refresh token for a fresh access token."""
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            "https://oauth2.googleapis.com/token",
            data={
                "client_id": os.environ["GOOGLE_CLIENT_ID"],
                "client_secret": os.environ["GOOGLE_CLIENT_SECRET"],
                "refresh_token": refresh_token,
                "grant_type": "refresh_token",
            },
        )
        resp.raise_for_status()
        return resp.json()["access_token"]


async def check_availability(doctor_id: str, date: str) -> dict[str, Any]:
    """
    Check available appointment slots for a doctor on a specific date.
    Returns a dict with success, slots list, and a human-readable message.

    Args:
        doctor_id: The UUID of the doctor.
        date: The date in YYYY-MM-DD format.
    """
    try:
        sb = _get_supabase()

        # Fetch doctor's Google credentials
        result = (
            sb.table("doctor_profiles")
            .select("google_refresh_token, google_calendar_id")
            .eq("id", doctor_id)
            .single()
            .execute()
        )
        dp = result.data
        if not dp:
            return {"success": False, "slots": [], "message": "Doctor profile not found"}
        if not dp.get("google_refresh_token"):
            return {"success": False, "slots": [], "message": "Doctor has not connected Google Calendar"}

        calendar_id = dp.get("google_calendar_id") or "primary"
        access_token = await _get_access_token(dp["google_refresh_token"])

        # Build time range for business hours 08:00–18:00 IST
        year, month, day = int(date[:4]), int(date[5:7]), int(date[8:10])
        day_start_ist = datetime(year, month, day, 8, 0, 0, tzinfo=IST)
        day_end_ist = datetime(year, month, day, 18, 0, 0, tzinfo=IST)
        time_min = day_start_ist.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        time_max = day_end_ist.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

        async with httpx.AsyncClient() as client:
            fb_resp = await client.post(
                "https://www.googleapis.com/calendar/v3/freeBusy",
                headers={"Authorization": f"Bearer {access_token}"},
                json={
                    "timeMin": time_min,
                    "timeMax": time_max,
                    "items": [{"id": calendar_id}],
                },
            )
            fb_resp.raise_for_status()
            fb_data = fb_resp.json()

        busy = fb_data.get("calendars", {}).get(calendar_id, {}).get("busy", [])

        # Generate 30-minute slots in IST
        slot_duration = timedelta(minutes=30)
        cursor = day_start_ist
        slots: list[dict[str, str]] = []

        while cursor + slot_duration <= day_end_ist:
            slot_start = cursor
            slot_end = cursor + slot_duration

            is_busy = any(
                slot_start < datetime.fromisoformat(b["end"].replace("Z", "+00:00")).astimezone(IST)
                and slot_end > datetime.fromisoformat(b["start"].replace("Z", "+00:00")).astimezone(IST)
                for b in busy
            )

            if not is_busy:
                slots.append({
                    "start": slot_start.isoformat(),
                    "end": slot_end.isoformat(),
                })
            cursor += slot_duration

        if not slots:
            return {"success": True, "slots": [], "message": f"No available slots on {date}. Try a different date."}

        return {
            "success": True,
            "slots": slots,
            "message": f"Found {len(slots)} available slot{'s' if len(slots) != 1 else ''} on {date}.",
        }

    except Exception as e:
        return {"success": False, "slots": [], "message": str(e)}


async def book_appointment(
    doctor_id: str,
    patient_id: str,
    slot_start: str,
    slot_end: str,
) -> dict[str, Any]:
    """
    Book an appointment for the patient with the specified doctor at the chosen time slot.
    Creates a Google Calendar event and records the appointment in the database.

    Args:
        doctor_id: The UUID of the doctor.
        patient_id: The UUID of the patient.
        slot_start: The appointment start time as an ISO 8601 datetime string.
        slot_end: The appointment end time as an ISO 8601 datetime string.
    """
    try:
        sb = _get_supabase()

        # Fetch doctor's Google credentials
        result = (
            sb.table("doctor_profiles")
            .select("google_refresh_token, google_calendar_id")
            .eq("id", doctor_id)
            .single()
            .execute()
        )
        dp = result.data
        if not dp:
            return {"success": False, "message": "Doctor profile not found"}
        if not dp.get("google_refresh_token"):
            return {"success": False, "message": "Doctor has not connected Google Calendar"}

        # Fetch names
        patient_result = sb.table("profiles").select("full_name").eq("id", patient_id).single().execute()
        doctor_result = sb.table("profiles").select("full_name").eq("id", doctor_id).single().execute()

        patient_name = patient_result.data.get("full_name", "Patient") if patient_result.data else "Patient"
        doctor_name = doctor_result.data.get("full_name", "Doctor") if doctor_result.data else "Doctor"

        calendar_id = dp.get("google_calendar_id") or "primary"
        access_token = await _get_access_token(dp["google_refresh_token"])

        # Create Google Calendar event
        async with httpx.AsyncClient() as client:
            event_resp = await client.post(
                f"https://www.googleapis.com/calendar/v3/calendars/{calendar_id}/events",
                headers={"Authorization": f"Bearer {access_token}"},
                json={
                    "summary": f"MedPrep: {patient_name} with Dr. {doctor_name}",
                    "start": {"dateTime": slot_start},
                    "end": {"dateTime": slot_end},
                    "description": "Pre-consultation appointment booked via MedPrep AI",
                },
            )
            event_resp.raise_for_status()
            event_data = event_resp.json()

        google_event_id = event_data["id"]

        # Compute duration
        start_dt = datetime.fromisoformat(slot_start)
        end_dt = datetime.fromisoformat(slot_end)
        duration_minutes = int((end_dt - start_dt).total_seconds() / 60)

        # Insert into appointments table
        appt_result = (
            sb.table("appointments")
            .insert({
                "patient_id": patient_id,
                "doctor_id": doctor_id,
                "scheduled_at": slot_start,
                "duration_minutes": duration_minutes,
                "google_event_id": google_event_id,
                "status": "scheduled",
            })
            .execute()
        )

        appointment_id = appt_result.data[0]["id"] if appt_result.data else None

        return {
            "success": True,
            "appointmentId": appointment_id,
            "googleEventId": google_event_id,
            "scheduledAt": slot_start,
            "message": "Appointment booked successfully!",
        }

    except Exception as e:
        return {
            "success": False,
            "appointmentId": None,
            "googleEventId": None,
            "scheduledAt": None,
            "message": str(e),
        }
