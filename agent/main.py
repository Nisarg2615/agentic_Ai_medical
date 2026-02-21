"""
MedPrep AI – LiveKit Voice Agent Entry Point.

Run with:
    cd agent
    uv run python main.py dev

Stack:
  STT  → Deepgram Nova-3 (multilingual, supports Hindi / English / 30+ languages)
  LLM  → OpenAI GPT-4o  (vision-enabled for triage, 4o for booking)
  TTS  → Cartesia Sonic-3
  VAD  → Silero
  Turn → Multilingual turn detector

Routing strategy:
  AgentServer only supports ONE rtc_session handler, so we dispatch internally:
    Room name starts with "triage-"  → TriageAgent  (7-step pre-consult interview)
    Everything else                  → BookingAgent (appointment booking)
  Both room types are created with agentName="medprep-agent" in the frontend.
"""

import asyncio
import json
import logging

from dotenv import load_dotenv

from livekit import agents, rtc
from livekit.agents import AgentServer, AgentSession, room_io
from livekit.plugins import cartesia, noise_cancellation, openai, silero
from livekit.plugins.turn_detector.multilingual import MultilingualModel

from agents.booking_agent import BookingAgent
from agents.triage_agent import TriageAgent

load_dotenv(".env.local")

log = logging.getLogger(__name__)

# ── Cartesia voice IDs ───────────────────────────────────────────────────────
# "Aarti - Conversationalist" – Cartesia Hindi/English bilingual female voice
CARTESIA_HINDI_VOICE_ID = "9cebb910-d4b7-4a4a-85a4-12c79137724c"

server = AgentServer()


def _noise_cancel(params):
    if params.participant.kind == rtc.ParticipantKind.PARTICIPANT_KIND_SIP:
        return noise_cancellation.BVCTelephony()
    return noise_cancellation.BVC()


def _parse_metadata(raw: str) -> dict:
    if not raw:
        return {}
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {}


@server.rtc_session(agent_name="medprep-agent")
async def medprep_session(ctx: agents.JobContext):
    """
    Single entry point for all MedPrep rooms.
    Routes to TriageAgent or BookingAgent based on room name prefix.
    """
    room_name = ctx.job.room.name or ""
    meta = _parse_metadata(ctx.job.room.metadata or "")

    log.info(f"[MedPrep] New session → room={room_name!r}, meta={meta}")

    # ── Build shared session components ─────────────────────────────────────
    # Tune Silero VAD to reduce CPU inference load on macOS:
    # - higher activation_threshold → fewer false triggers
    # - shorter min_silence_duration → faster turn detection
    vad = silero.VAD.load(
        activation_threshold=0.65,
        min_silence_duration=0.3,
        min_speech_duration=0.05,
    )
    turn_detection = MultilingualModel()

    # ── Route: triage vs booking ─────────────────────────────────────────────
    is_triage = room_name.startswith("triage-")

    if is_triage:
        log.info("[MedPrep] → Dispatching to TriageAgent")

        appointment_id = meta.get("appointment_id")
        patient_id = meta.get("patient_id")
        doctor_id = meta.get("doctor_id")
        patient_name = meta.get("patient_name")

        session = AgentSession(
            stt="deepgram/nova-3:multi",
            llm=openai.LLM(
                model="gpt-4o",
                base_url="https://ai-gateway.vercel.sh/v1",
            ),
            tts=cartesia.TTS(
                model="sonic-3",
                voice=CARTESIA_HINDI_VOICE_ID,
                language="en",
            ),
            vad=vad,
            turn_detection=turn_detection,
        )

        # Re-broadcast user STT transcripts to the frontend
        @session.on("user_input_transcribed")
        def _on_user_transcript(event) -> None:  # type: ignore[no-untyped-def]
            payload = json.dumps({"text": event.transcript, "is_final": event.is_final})

            async def _pub():
                try:
                    await ctx.room.local_participant.publish_data(
                        payload, topic="user_transcript"
                    )
                except Exception as exc:
                    log.error(f"[Triage] publish user_transcript failed: {exc}")

            asyncio.ensure_future(_pub())

        await session.start(
            room=ctx.room,
            agent=TriageAgent(
                appointment_id=appointment_id,
                patient_id=patient_id,
                doctor_id=doctor_id,
                patient_name=patient_name,
                room_name=room_name,
            ),
            room_options=room_io.RoomOptions(
                audio_input=room_io.AudioInputOptions(
                    noise_cancellation=_noise_cancel,
                ),
            ),
        )
        # TriageAgent.on_enter() fires automatically and starts the interview

    else:
        log.info("[MedPrep] → Dispatching to BookingAgent")

        doctor_id = meta.get("doctor_id")
        doctor_name = meta.get("doctor_name")
        patient_id = meta.get("patient_id")
        patient_name = meta.get("patient_name")

        session = AgentSession(
            stt="deepgram/nova-3:multi",
            llm=openai.LLM(
                model="gpt-4o",
                base_url="https://ai-gateway.vercel.sh/v1",
            ),
            tts=cartesia.TTS(
                model="sonic-3",
                voice=CARTESIA_HINDI_VOICE_ID,
                language="hi",
            ),
            vad=vad,
            turn_detection=turn_detection,
        )

        @session.on("user_input_transcribed")
        def _on_user_transcript_booking(event) -> None:  # type: ignore[no-untyped-def]
            payload = json.dumps({"text": event.transcript, "is_final": event.is_final})

            async def _pub():
                try:
                    await ctx.room.local_participant.publish_data(
                        payload, topic="user_transcript"
                    )
                except Exception as exc:
                    log.error(f"[Booking] publish user_transcript failed: {exc}")

            asyncio.ensure_future(_pub())

        await session.start(
            room=ctx.room,
            agent=BookingAgent(
                doctor_id=doctor_id,
                doctor_name=doctor_name,
                patient_id=patient_id,
                patient_name=patient_name,
            ),
            room_options=room_io.RoomOptions(
                audio_input=room_io.AudioInputOptions(
                    noise_cancellation=_noise_cancel,
                ),
            ),
        )

        await session.generate_reply(
            instructions=(
                "Greet the patient warmly. Introduce yourself as MedPrep AI's "
                "appointment booking assistant. Ask how you can help them today. "
                "Keep it to one or two sentences. "
                "If you know the doctor's name, mention you can help book with that doctor."
            ),
        )


if __name__ == "__main__":
    agents.cli.run_app(server)
