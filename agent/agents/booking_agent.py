"""
MedPrep AI – Multilingual Appointment Booking Voice Agent.

Uses:
  - Deepgram Nova-3 (multi) for STT – supports Hindi, English, and 30+ languages
  - Cartesia Sonic-3 for TTS – with Hindi language setting
  - OpenAI GPT-4o for LLM
  - Silero VAD + Multilingual Turn Detector
"""

from __future__ import annotations

from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

from livekit.agents import Agent, RunContext, function_tool

IST = ZoneInfo("Asia/Kolkata")


class BookingAgent(Agent):
    """Voice agent that helps patients book medical appointments.

    Mirrors the functionality of the AI SDK chatbot at
    src/app/api/chat/book/route.ts but works over voice with LiveKit.
    """

    def __init__(
        self,
        *,
        doctor_id: str | None = None,
        doctor_name: str | None = None,
        patient_id: str | None = None,
        patient_name: str | None = None,
    ) -> None:
        now = datetime.now(IST)
        current_datetime = now.strftime("%A, %B %d, %Y, %I:%M %p IST")
        today_iso = now.strftime("%Y-%m-%d")

        doctor_context = (
            f"IMPORTANT: The patient has ALREADY selected Dr. {doctor_name} from the UI. "
            f"The doctor's unique ID is: {doctor_id}. "
            "You MUST use this exact doctor ID when calling check_availability and book_appointment. "
            "Do NOT ask the patient which doctor they want — they have already chosen. "
            f"Simply greet them and help them book with Dr. {doctor_name}."
            if doctor_id
            else "No specific doctor has been pre-selected. Ask which doctor the patient wants to see."
        )

        patient_context = (
            f"The current patient's name is: {patient_name}. Their patient ID is: {patient_id}. "
            "Always use this exact patient ID when calling book_appointment. "
            f"Address the patient by their name ({patient_name}) — do NOT ask for their name, you already know it."
            if patient_id and patient_name
            else (
                f"The current patient's ID is: {patient_id}. Always use this exact patient ID when calling book_appointment."
                if patient_id
                else "The patient has not been identified yet. You may use a placeholder patient ID if needed."
            )
        )

        super().__init__(
            instructions=f"""You are a friendly, multilingual medical appointment booking voice assistant for MedPrep AI.
Your job is to help patients book appointments with doctors over a voice call.

Current date and time: {current_datetime}
Today's date (for tool calls): {today_iso}

{doctor_context}

{patient_context}

Language Rules:
- DETECT the language the patient is speaking and RESPOND in that SAME LANGUAGE
- You natively understand and speak ALL Indian languages fluently: Hindi (हिन्दी), Tamil (தமிழ்), Telugu (తెలుగు), Kannada (ಕನ್ನಡ), Malayalam (മലയാളം), Bengali (বাংলা), Marathi (मराठी), Gujarati (ગુજરાતી), Punjabi (ਪੰਜਾਬੀ), Odia (ଓଡ଼ିଆ), Assamese (অসমীয়া), Urdu (اردو), and more
- You also understand English, French, Arabic, Spanish, and 30+ other languages
- If the patient code-switches (e.g. Hinglish), match their style naturally

Booking Rules:
- Be warm, concise, and professional — keep responses short for voice (1-2 sentences)
- When the patient says "today", "tomorrow", "next Monday" etc., resolve it to a concrete YYYY-MM-DD date using the current date above before calling check_availability
- When asked for availability, call check_availability immediately with the resolved date
- Slot times are provided as ISO 8601 strings with IST offset (+05:30). Present them in IST: "9 AM to 9:30 AM IST", "10 AM to 10:30 AM IST", etc.
- Once the patient picks a slot, confirm once then call book_appointment
- After booking, give a friendly one-line confirmation with the date and time
- If no slots are available, suggest trying the next available weekday
- NEVER invent slot times — always call the check_availability tool
- Do NOT use complex formatting, emojis, asterisks, or markdown — you are speaking, not writing
- Keep all responses concise for voice — no more than 3 sentences""",
        )

        self._doctor_id = doctor_id
        self._doctor_name = doctor_name
        self._patient_id = patient_id
        self._patient_name = patient_name

    # ── Tools ─────────────────────────────────────────────────────────────

    @function_tool()
    async def check_availability(
        self,
        context: RunContext,
        doctor_id: str,
        date: str,
    ) -> dict[str, Any]:
        """Check available appointment slots for a doctor on a specific date.
        Returns a list of free 30-minute time slots.

        Args:
            doctor_id: The UUID of the doctor to check availability for.
            date: The date to check in YYYY-MM-DD format (e.g. '2026-02-25').
        """
        from tools.booking_tools import check_availability as _check

        return await _check(doctor_id, date)

    @function_tool()
    async def book_appointment(
        self,
        context: RunContext,
        doctor_id: str,
        patient_id: str,
        slot_start: str,
        slot_end: str,
    ) -> dict[str, Any]:
        """Book an appointment for the patient with the specified doctor at the chosen time slot.
        Call this ONLY after the patient has confirmed the exact slot they want.

        Args:
            doctor_id: The UUID of the doctor.
            patient_id: The UUID of the patient.
            slot_start: The appointment start time as an ISO 8601 datetime string.
            slot_end: The appointment end time as an ISO 8601 datetime string.
        """
        from tools.booking_tools import book_appointment as _book

        return await _book(doctor_id, patient_id, slot_start, slot_end)
