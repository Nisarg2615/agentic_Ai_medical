"""
Supabase persistence helpers for the triage agent.
Uses the service role key — never exposed to the client.
"""

from __future__ import annotations

import os
from typing import Any

from supabase import create_async_client, AsyncClient


async def _get_supabase() -> AsyncClient:
    url = os.environ["SUPABASE_URL"]
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    return await create_async_client(url, key)


async def save_triage_record(
    *,
    appointment_id: str,
    patient_id: str,
    doctor_id: str,
    livekit_room_name: str,
    chief_complaint: str | None = None,
    symptoms: list[dict] | None = None,
    pain_scale: int | None = None,
    duration_of_symptoms: str | None = None,
    medications_taken: list[str] | None = None,
    allergies_reported: list[str] | None = None,
    vital_signs: dict | None = None,
    follow_up_questions: list | None = None,
    ai_summary: str | None = None,
    urgency_assessment: str = "routine",
    transcript: str | None = None,
    recording_url: str | None = None,
) -> dict[str, Any]:
    """
    Upsert a triage_records row.  Returns the upserted record.
    Uses `appointment_id` as the uniqueness key so repeated partial saves
    accumulate into one row rather than creating duplicates.
    """
    sb = await _get_supabase()

    payload: dict[str, Any] = {
        "appointment_id": appointment_id,
        "patient_id": patient_id,
        "doctor_id": doctor_id,
        "livekit_room_name": livekit_room_name,
        "urgency_assessment": urgency_assessment,
    }
    if chief_complaint is not None:
        payload["chief_complaint"] = chief_complaint
    if symptoms is not None:
        payload["symptoms"] = symptoms
    if pain_scale is not None:
        payload["pain_scale"] = pain_scale
    if duration_of_symptoms is not None:
        payload["duration_of_symptoms"] = duration_of_symptoms
    if medications_taken is not None:
        payload["medications_taken"] = medications_taken
    if allergies_reported is not None:
        payload["allergies_reported"] = allergies_reported
    if vital_signs is not None:
        payload["vital_signs"] = vital_signs
    if follow_up_questions is not None:
        payload["follow_up_questions"] = follow_up_questions
    if ai_summary is not None:
        payload["ai_summary"] = ai_summary
    if urgency_assessment is not None:
        payload["urgency_assessment"] = urgency_assessment
    if transcript is not None:
        payload["transcript"] = transcript
    if recording_url is not None:
        payload["recording_url"] = recording_url

    # Check if a record already exists for this appointment
    # Use .limit(1) instead of .maybe_single() — the latter returns None
    # directly in supabase-py 2.x when no row is found, causing .data to crash.
    existing_resp = await (
        sb.table("triage_records")
        .select("id")
        .eq("appointment_id", appointment_id)
        .limit(1)
        .execute()
    )
    record_exists = bool(existing_resp.data)

    if record_exists:
        # Record exists — update only the non-identity fields being set now
        update_payload = {
            k: v for k, v in payload.items()
            if k not in ("appointment_id", "patient_id", "doctor_id")
        }
        result = await (
            sb.table("triage_records")
            .update(update_payload)
            .eq("appointment_id", appointment_id)
            .execute()
        )
    else:
        result = await (
            sb.table("triage_records")
            .insert(payload)
            .execute()
        )

    return result.data[0] if result.data else {}


async def update_appointment_status(
    appointment_id: str,
    status: str,
    urgency: str | None = None,
) -> dict[str, Any]:
    """
    Update appointments.status (and optionally urgency) for a given appointment.
    Valid status values: scheduled | triage_in_progress | triage_complete |
                        in_consultation | completed | cancelled
    """
    sb = await _get_supabase()

    updates: dict[str, Any] = {"status": status}
    if urgency is not None:
        updates["urgency"] = urgency

    result = await (
        sb.table("appointments")
        .update(updates)
        .eq("id", appointment_id)
        .execute()
    )
    return result.data[0] if result.data else {}
