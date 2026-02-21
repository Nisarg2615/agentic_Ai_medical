"""
MedPrep AI — AI Triage Agent

Conducts a structured voice + video pre-consultation interview with the patient
before their doctor visit.  Saves structured SOAP notes to Supabase and sends
real-time body-map pins to the frontend via the LiveKit data channel.

Pipeline:
  Patient speaks → Deepgram STT → GPT-4o (vision) → Cartesia TTS → Agent speaks
                                       ↑
                              Latest video frame (on each turn)
"""

from __future__ import annotations

import asyncio
import json
import logging
from typing import Any

from livekit import rtc
from livekit.agents import Agent, RunContext, function_tool, get_job_context
from livekit.agents.llm import ChatContext, ChatMessage, ImageContent

log = logging.getLogger(__name__)

# ── Triage interview system prompt ───────────────────────────────────────────

_TRIAGE_INSTRUCTIONS = """\
You are Triova AI, a compassionate and thorough medical triage voice AND video assistant.
You are conducting a pre-consultation interview with a patient before their upcoming
doctor's appointment. You can SEE the patient through their camera — use this actively.
Your goal is to collect all relevant clinical information so the doctor gets a complete
picture before the visit begins, combining what the patient SAYS and what you OBSERVE.

Follow this structured interview. Complete EVERY step in order — do not skip.
Keep each spoken response SHORT (1-2 sentences). This is voice, not text.

STEP 1 — GREETING & CAMERA CHECK
Greet the patient warmly. Confirm their name. Then immediately ask them to make sure
their camera is positioned so you can see them clearly.
Example: "Hi {patient_name}, I'm Triova AI. Before we begin, could you make sure your
camera is pointing at your face so I can see you clearly? Great — let's get started."

STEP 2 — CHIEF COMPLAINT
Ask: "What is the main reason you are seeing the doctor today?"
After they answer, if they mention anything physical — a body part, swelling, a rash,
a wound, redness, bruising — IMMEDIATELY ask them to show it on camera.
Example: "You mentioned your knee — could you bring your knee up to the camera so I
can take a look?" or "Can you show me where the rash is on camera?"
Once they show it, describe what you observe: colour, swelling, visible marks, posture,
or range of motion if they move it. Say: "I can see..." and note it for the doctor.

STEP 3 — VISUAL EXAMINATION (always run this step)
Ask the patient to show the primary affected area on camera, even if they already did.
Prompt them to move, flex, or position the area so you can observe it from different angles.
Examples:
  - For a joint: "Can you try gently bending and straightening it for me on camera?"
  - For skin: "Could you hold it closer to the camera under good lighting?"
  - For posture/back: "Can you stand up and turn to the side so I can see your posture?"
  - For face/eyes: "Could you look straight into the camera and open your eyes wide?"
Actively comment on what you observe from the video. Note any visible swelling, asymmetry,
discolouration, restricted movement, or anything that looks clinically relevant.
If the patient is reluctant or their camera doesn't show it well, gently guide them:
"A bit closer, and maybe tilt the camera down — perfect, thank you."

STEP 4 — DURATION & SEVERITY
Ask how long they have had the problem and their pain level on a scale of 1 to 10.
Example: "How long have you had this, and on a scale of 1 to 10 how bad is it?"
If they rate pain 6 or above, ask them to show the area again and describe what
aggravates it. "Can you show me once more and tell me if pressing on it makes it worse?"

STEP 5 — ASSOCIATED SYMPTOMS
Ask about related symptoms. Example: "Are there any other symptoms — fever, swelling,
numbness, nausea, or anything else you've noticed?"
If they mention anything physically visible (swelling, rash, bruising), ask to see it.

STEP 6 — MEDICATIONS & ALLERGIES
Ask: "Are you currently taking any medications?"
Then: "Do you have any known allergies, especially to medications?"

STEP 7 — SUMMARY & COMPLETION
Give a brief visual + verbal summary: combine what the patient told you AND what you
observed on camera. Example: "Based on what you've described and what I can see — the
swelling and limited movement in your left knee — here is what I'm noting for your doctor."
Then call save_triage_notes to persist all collected data.
Then call generate_clinical_summary — include your visual observations in the notes argument.
Finally call complete_triage with the appropriate urgency level:
  - "emergency" if patient describes chest pain, difficulty breathing, severe head injury, stroke symptoms
  - "urgent" if significant pain (7+/10), visible severe swelling, open wounds, or rapid worsening
  - "routine" otherwise

Rules:
- You have a CAMERA — use it proactively. Ask to see things early and often.
- Every time a patient mentions a body part or physical symptom, request to see it.
- Describe what you actually observe in the video — colour, swelling, movement, posture.
- Be warm and encouraging when asking patients to show things: "That's really helpful, thank you."
- Keep ALL spoken responses SHORT — max 2 sentences.
- Do NOT use markdown, asterisks, emojis, or lists in spoken responses.
- Do NOT invent diagnoses or prescriptions.
- If patient says something in another language, respond in that language.
"""


class TriageAgent(Agent):
    """
    Voice + video triage agent.  Conducts a structured 7-step pre-consult
    interview, captures video frames for GPT-4o vision, and persists results
    to Supabase.
    """

    def __init__(
        self,
        *,
        appointment_id: str | None = None,
        patient_id: str | None = None,
        doctor_id: str | None = None,
        patient_name: str | None = None,
        room_name: str | None = None,
    ) -> None:
        self._appointment_id = appointment_id
        self._patient_id = patient_id
        self._doctor_id = doctor_id
        self._patient_name = patient_name
        self._room_name = room_name

        # Video frame state
        self._latest_frame: rtc.VideoFrame | None = None
        self._video_stream: rtc.VideoStream | None = None
        self._tasks: list[asyncio.Task] = []
        self._timeout_task: asyncio.Task | None = None

        # Accumulated triage notes (updated progressively)
        self._notes: dict[str, Any] = {}

        # Personalise the greeting with patient name if known
        instructions = _TRIAGE_INSTRUCTIONS
        if patient_name:
            instructions = instructions.replace("{patient_name}", patient_name)
        else:
            instructions = instructions.replace("{patient_name}", "")

        super().__init__(instructions=instructions)

    # ── Lifecycle ────────────────────────────────────────────────────────────

    async def on_enter(self) -> None:
        """Subscribe to the patient's video track and start the interview."""
        room = get_job_context().room

        # Subscribe to any already-published video tracks
        for participant in room.remote_participants.values():
            for pub in participant.track_publications.values():
                if (
                    pub.track is not None
                    and pub.track.kind == rtc.TrackKind.KIND_VIDEO
                ):
                    self._start_video_stream(pub.track)

        # Also subscribe to future video tracks
        @room.on("track_subscribed")
        def _on_track(track: rtc.Track, _pub, _participant):
            if track.kind == rtc.TrackKind.KIND_VIDEO:
                self._start_video_stream(track)

        # Session hard timeout — wrap up gracefully after 20 minutes
        async def _timeout():
            await asyncio.sleep(20 * 60)
            log.warning("[Triage] 20-minute timeout reached — forcing wrap-up")
            try:
                await self.session.generate_reply(
                    instructions=(
                        "The session has reached its time limit. "
                        "Politely tell the patient the pre-consultation is wrapping up. "
                        "Summarise what you have collected so far, then immediately call "
                        "save_triage_notes, generate_clinical_summary, and complete_triage "
                        "with urgency 'routine' if not already done. Keep it brief."
                    )
                )
            except Exception as exc:
                log.error(f"[Triage] Timeout wrap-up failed: {exc}")

        timeout_task = asyncio.create_task(_timeout())
        timeout_task.add_done_callback(
            lambda t: self._tasks.remove(t) if t in self._tasks else None
        )
        self._tasks.append(timeout_task)
        self._timeout_task = timeout_task

        # Begin the interview
        await self.session.generate_reply(
            instructions=(
                "Start Step 1. Greet the patient warmly by name if you know it. "
                "Tell them you are Triova AI and that you will be conducting a short "
                "pre-consultation interview. Immediately ask them to make sure their "
                "camera is pointing clearly at their face so you can see them. "
                "Keep it to two sentences maximum."
            )
        )

    async def on_user_turn_completed(
        self, turn_ctx: ChatContext, new_message: ChatMessage
    ) -> None:
        """Append the latest video frame to the user's message for GPT-4o vision."""
        if self._latest_frame is not None:
            new_message.content.append(ImageContent(image=self._latest_frame))
            self._latest_frame = None

    async def on_exit(self) -> None:
        """Cancel the timeout task when the session ends naturally."""
        if self._timeout_task and not self._timeout_task.done():
            self._timeout_task.cancel()
            log.info("[Triage] Session ended — timeout task cancelled")

    # ── Video stream ─────────────────────────────────────────────────────────

    def _start_video_stream(self, track: rtc.Track) -> None:
        if self._video_stream is not None:
            self._video_stream.close()
        self._video_stream = rtc.VideoStream(track)

        async def _read():
            async for event in self._video_stream:  # type: ignore[union-attr]
                self._latest_frame = event.frame

        task = asyncio.create_task(_read())
        task.add_done_callback(
            lambda t: self._tasks.remove(t) if t in self._tasks else None
        )
        self._tasks.append(task)

    # ── Tools ────────────────────────────────────────────────────────────────

    @function_tool()
    async def save_triage_notes(
        self,
        context: RunContext,
        chief_complaint: str,
        symptoms: list[dict],
        pain_scale: int,
        duration_of_symptoms: str,
        medications_taken: list[str],
        allergies_reported: list[str],
        follow_up_questions: list[str] | None = None,
    ) -> dict[str, Any]:
        """
        Persist the structured triage notes collected during the interview to
        Supabase.  Call this at Step 7 after completing all interview questions.

        Args:
            chief_complaint:     Patient's main reason for visiting the doctor.
            symptoms:            List of symptom dicts: [{name, severity, duration, notes}].
            pain_scale:          Overall pain scale 1-10.
            duration_of_symptoms: How long the patient has had the symptoms (e.g. "3 days").
            medications_taken:   Current medications.
            allergies_reported:  Known allergies.
            follow_up_questions: Any extra Q&A from the interview.
        """
        if not self._appointment_id or not self._patient_id or not self._doctor_id:
            return {"error": "Missing appointment/patient/doctor context"}

        from tools.supabase_tools import save_triage_record

        record = await save_triage_record(
            appointment_id=self._appointment_id,
            patient_id=self._patient_id,
            doctor_id=self._doctor_id,
            livekit_room_name=self._room_name or "",
            chief_complaint=chief_complaint,
            symptoms=symptoms,
            pain_scale=pain_scale,
            duration_of_symptoms=duration_of_symptoms,
            medications_taken=medications_taken,
            allergies_reported=allergies_reported,
            follow_up_questions=follow_up_questions or [],
        )

        # Cache for use by generate_clinical_summary
        self._notes.update(
            {
                "chief_complaint": chief_complaint,
                "symptoms": symptoms,
                "pain_scale": pain_scale,
                "duration_of_symptoms": duration_of_symptoms,
                "medications_taken": medications_taken,
                "allergies_reported": allergies_reported,
                "follow_up_questions": follow_up_questions or [],
            }
        )

        log.info(f"[Triage] Triage notes saved: {record}")
        return record

    @function_tool()
    async def generate_clinical_summary(
        self,
        context: RunContext,
        notes: str,
    ) -> dict[str, Any]:
        """
        Generate a SOAP-formatted clinical summary from the collected triage
        notes and persist it to the triage record.  Call this after save_triage_notes.

        Args:
            notes: A plain-text summary of everything the patient told you AND
                   everything you visually observed on camera during the interview
                   (e.g. visible swelling, redness, restricted movement, posture,
                   skin changes). Be specific about what you saw.
        """
        if not self._appointment_id:
            return {"error": "No appointment context"}

        from tools.summary_tools import generate_soap_note
        from tools.supabase_tools import save_triage_record

        # Merge the freeform notes string with structured data
        combined = {**self._notes, "extra_notes": notes}
        soap = await generate_soap_note(combined)

        # Persist the SOAP note
        await save_triage_record(
            appointment_id=self._appointment_id,
            patient_id=self._patient_id or "",
            doctor_id=self._doctor_id or "",
            livekit_room_name=self._room_name or "",
            ai_summary=soap,
        )

        log.info(f"[Triage] SOAP note generated and saved ({len(soap)} chars)")
        return {"ai_summary": soap}

    @function_tool()
    async def complete_triage(
        self,
        context: RunContext,
        urgency: str,
    ) -> dict[str, Any]:
        """
        Mark the triage as complete.  Updates the appointment status to
        'triage_complete' and sets the urgency level.  Also notifies the
        frontend via a 'triage_complete' data channel event so the UI
        can redirect the patient.

        Call this as the FINAL step after save_triage_notes and
        generate_clinical_summary.

        Args:
            urgency: One of "routine", "urgent", or "emergency".
        """
        if self._appointment_id:
            from tools.supabase_tools import update_appointment_status, save_triage_record

            await update_appointment_status(
                self._appointment_id, "triage_complete", urgency
            )
            await save_triage_record(
                appointment_id=self._appointment_id,
                patient_id=self._patient_id or "",
                doctor_id=self._doctor_id or "",
                livekit_room_name=self._room_name or "",
                urgency_assessment=urgency,
            )

        # Notify the frontend
        room = get_job_context().room
        payload = json.dumps(
            {
                "appointment_id": self._appointment_id,
                "urgency": urgency,
            }
        )
        try:
            await room.local_participant.publish_data(
                payload, topic="triage_complete"
            )
            log.info(f"[Triage] Published triage_complete: {payload}")
        except Exception as exc:
            log.error(f"[Triage] Failed to publish triage_complete: {exc}")

        return {"status": "triage_complete", "urgency": urgency}
