"""
MedPrep AI – LiveKit Voice Agent Entry Point.

Run with:
    cd agent
    uv run python main.py dev

Stack:
  STT  → Deepgram Nova-3 (multilingual, supports Hindi)
  LLM  → OpenAI GPT-4o
  TTS  → Cartesia Sonic-3 (Hindi voice)
  VAD  → Silero
  Turn → Multilingual turn detector
"""

from dotenv import load_dotenv

from livekit import agents, rtc
from livekit.agents import AgentServer, AgentSession, room_io
from livekit.plugins import cartesia, noise_cancellation, openai, silero
from livekit.plugins.turn_detector.multilingual import MultilingualModel

from agents.booking_agent import BookingAgent

load_dotenv(".env.local")


# ── Cartesia Hindi voice ID ──────────────────────────────────────────────────
# "Aarti - Conversationalist" – a Cartesia Hindi female voice.
# You can swap this for any Cartesia voice that supports Hindi.
# Browse voices at https://play.cartesia.ai/
CARTESIA_HINDI_VOICE_ID = "9cebb910-d4b7-4a4a-85a4-12c79137724c"


server = AgentServer()


@server.rtc_session(agent_name="medprep-booking-agent")
async def booking_agent(ctx: agents.JobContext):
    """Entry point for the appointment-booking voice agent."""

    # Read room metadata set by the frontend when creating the room.
    # IMPORTANT: Use ctx.job.room.metadata (proto Room from server) NOT ctx.room.metadata
    # (rtc Room which hasn't connected yet and has no metadata).
    metadata = ctx.job.room.metadata or ""
    doctor_id: str | None = None
    doctor_name: str | None = None
    patient_id: str | None = None
    patient_name: str | None = None

    import logging
    logging.info(f"[MedPrep] Room metadata from ctx.job.room: {metadata!r}")

    if metadata:
        import json

        try:
            meta = json.loads(metadata)
            doctor_id = meta.get("doctor_id")
            doctor_name = meta.get("doctor_name")
            patient_id = meta.get("patient_id")
            patient_name = meta.get("patient_name")
        except json.JSONDecodeError:
            pass

    import logging
    logging.info(f"[MedPrep] Parsed → doctor_id={doctor_id}, doctor_name={doctor_name}, patient_id={patient_id}, patient_name={patient_name}")

    session = AgentSession(
        # STT: Deepgram Nova-3 with multilingual model – auto-detects Hindi, English, etc.
        stt="deepgram/nova-3:multi",
        # LLM: OpenAI GPT-4o via Vercel AI Gateway proxy
        llm=openai.LLM(
            model="gpt-4o",
            base_url="https://ai-gateway.vercel.sh/v1",
        ),
        # TTS: Cartesia Sonic-3 with a Hindi-capable voice (using Cartesia API directly)
        tts=cartesia.TTS(
            model="sonic-3",
            voice=CARTESIA_HINDI_VOICE_ID,
            language="hi",
        ),
        # VAD: Silero Voice Activity Detection
        vad=silero.VAD.load(),
        # Turn detection: Multilingual model (handles Hindi + English code-switching)
        turn_detection=MultilingualModel(),
    )

    import asyncio
    import json as _json
    import logging as _logging

    @session.on("user_input_transcribed")
    def on_user_transcribed(event) -> None:  # type: ignore[no-untyped-def]
        """Re-broadcast user STT transcript to the room via data channel.

        The frontend listens on topic 'user_transcript' with useDataChannel.
        """
        payload = _json.dumps({
            "text": event.transcript,
            "is_final": event.is_final,
        })
        _logging.info(f"[MedPrep] Publishing user transcript via data channel: {payload}")

        async def _publish() -> None:
            try:
                await ctx.room.local_participant.publish_data(
                    payload, topic="user_transcript"
                )
                _logging.info("[MedPrep] User transcript published OK")
            except Exception as exc:
                _logging.error(f"[MedPrep] publish_data failed: {exc}")

        asyncio.ensure_future(_publish())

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
                noise_cancellation=lambda params: (
                    noise_cancellation.BVCTelephony()
                    if params.participant.kind == rtc.ParticipantKind.PARTICIPANT_KIND_SIP
                    else noise_cancellation.BVC()
                ),
            ),
        ),
    )

    # Greet the user
    await session.generate_reply(
        instructions=(
            "Greet the patient warmly. Introduce yourself as MedPrep AI's appointment booking assistant. "
            "Ask how you can help them today. Keep it to one or two sentences. "
            "If you know the doctor's name, mention that you can help book with that doctor."
        ),
    )


if __name__ == "__main__":
    agents.cli.run_app(server)
