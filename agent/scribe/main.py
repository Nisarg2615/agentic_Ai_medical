"""
MedPrep AI Scribe – Standalone LiveKit STT Agent with Speaker Diarization.

Run with:
    cd agent/scribe
    uv run python main.py dev

Stack:
  STT  → Speechmatics (enhanced mode, auto language detection, speaker diarization)
  VAD  → Silero (for noise gating / speech detection)
  NC   → LiveKit BVC noise cancellation

This agent has NO LLM or TTS pipeline. It is a pure transcription service.
It subscribes to the doctor's audio track, runs Speechmatics real-time STT
with diarization enabled, and streams speaker-tagged transcripts back to the
frontend via LiveKit data channels.

Room name convention: "scribe-{appointmentId}"
Agent name: "scribe-agent"

On receiving a "scribe_stop" data message from the doctor, the agent saves the
accumulated transcript to the appointments.consultation_transcript JSONB column
and gracefully disconnects.
"""

import asyncio
import json
import logging
import os
import time

from dotenv import load_dotenv

from livekit import agents, rtc
from livekit.agents import AgentServer
from livekit.agents.stt import SpeechEventType, SpeechEvent
from livekit.plugins import noise_cancellation, silero, speechmatics
from typing import AsyncIterable

from supabase import create_async_client, AsyncClient

load_dotenv("../../.env.local")
load_dotenv(".env.local")

log = logging.getLogger("scribe-agent")

# Pre-warm Silero VAD at import time so it's ready before the first session.
# Speechmatics STT plugin uses Silero internally; downloading it during a live
# session causes the first ~8 seconds of audio to be lost.
log.info("[Scribe] Pre-loading Silero VAD model...")
try:
    _vad = silero.VAD.load()
    log.info("[Scribe] Silero VAD ready")
except Exception as _e:
    log.warning(f"[Scribe] Silero pre-warm failed (will retry on first session): {_e}")

server = AgentServer()


# ── Supabase helpers ─────────────────────────────────────────────────────────

async def _get_supabase() -> AsyncClient:
    url = os.environ["SUPABASE_URL"]
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    return await create_async_client(url, key)


async def save_transcript(appointment_id: str, transcript: list[dict]) -> None:
    """Save the accumulated transcript to appointments.consultation_transcript."""
    sb = await _get_supabase()
    await (
        sb.table("appointments")
        .update({"consultation_transcript": transcript})
        .eq("id", appointment_id)
        .execute()
    )
    log.info(f"[Scribe] Saved {len(transcript)} transcript entries for appointment {appointment_id}")


# ── Noise cancellation ───────────────────────────────────────────────────────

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


# ── Main session handler ─────────────────────────────────────────────────────

@server.rtc_session(agent_name="scribe-agent")
async def scribe_session(ctx: agents.JobContext):
    """
    Pure STT transcription agent with speaker diarization.
    No LLM/TTS – subscribes to audio tracks and streams transcripts.
    """
    room_name = ctx.job.room.name or ""
    meta = _parse_metadata(ctx.job.room.metadata or "")

    appointment_id = meta.get("appointment_id", "")
    doctor_id = meta.get("doctor_id", "")
    patient_id = meta.get("patient_id", "")
    # Language for STT — defaults to "hi" (handles Hindi/English code-switching).
    # Pass "ta" for Tamil, "te" for Telugu, "bn" for Bengali, "en" for English-only, etc.
    language = meta.get("language", "hi")

    log.info(f"[Scribe] New session → room={room_name!r}, appointment={appointment_id}")

    # ── Must explicitly connect when not using AgentSession ──────────────
    await ctx.connect()
    log.info(f"[Scribe] Connected to room {room_name!r}")

    # Accumulated transcript entries
    transcript: list[dict] = []
    stop_event = asyncio.Event()
    active_tasks: set[asyncio.Task] = set()

    # ── Listen for stop signal from the doctor ──────────────────────────
    @ctx.room.on("data_received")
    def on_data_received(data_packet: rtc.DataPacket):
        try:
            topic = data_packet.topic or ""
            if topic == "scribe_stop":
                log.info("[Scribe] Received stop signal from doctor")
                stop_event.set()
        except Exception as exc:
            log.error(f"[Scribe] Error processing data: {exc}")

    # ── Process audio tracks with STT + diarization ─────────────────────
    @ctx.room.on("track_subscribed")
    def on_track_subscribed(
        track: rtc.RemoteTrack,
        publication: rtc.RemoteTrackPublication,
        participant: rtc.RemoteParticipant,
    ):
        if track.kind != rtc.TrackKind.KIND_AUDIO:
            return

        log.info(f"[Scribe] Subscribed to audio track from {participant.identity}")
        task = asyncio.create_task(
            process_audio_track(ctx, track, participant, transcript, stop_event, language)
        )
        active_tasks.add(task)
        task.add_done_callback(active_tasks.discard)

    # Wait until stop signal or room disconnect
    try:
        await stop_event.wait()
    except asyncio.CancelledError:
        log.info("[Scribe] Session cancelled")

    # Give a moment for any final transcripts to arrive
    await asyncio.sleep(1.0)

    # Save transcript to Supabase
    if appointment_id and transcript:
        try:
            await save_transcript(appointment_id, transcript)

            # Notify frontend that save is complete
            await ctx.room.local_participant.publish_data(
                json.dumps({"status": "saved", "count": len(transcript)}),
                topic="scribe_saved",
            )
        except Exception as exc:
            log.error(f"[Scribe] Failed to save transcript: {exc}")
            await ctx.room.local_participant.publish_data(
                json.dumps({"status": "error", "error": str(exc)}),
                topic="scribe_saved",
            )
    else:
        log.warning("[Scribe] No transcript to save or no appointment_id")
        await ctx.room.local_participant.publish_data(
            json.dumps({"status": "empty"}),
            topic="scribe_saved",
        )

    # Clean up
    for task in active_tasks:
        task.cancel()

    # Brief delay before disconnect
    await asyncio.sleep(0.5)


async def process_audio_track(
    ctx: agents.JobContext,
    track: rtc.RemoteTrack,
    participant: rtc.RemoteParticipant,
    transcript: list[dict],
    stop_event: asyncio.Event,
    language: str = "hi",
) -> None:
    """
    Process a single audio track with Speechmatics STT + diarization.
    Streams transcript events back to the frontend via data channels.
    """
    stt = speechmatics.STT(
        language=language,          # "hi" handles Hindi+English code-switching
        enable_diarization=True,
        speaker_active_format="{speaker_id}: {text}",
        speaker_sensitivity=0.7,
        include_partials=True,
    )

    log.info(f"[Scribe] Starting STT stream (language={language!r}, diarization=True)")

    stt_stream = stt.stream()
    audio_stream = rtc.AudioStream(track)

    session_start_time = time.time()

    async def consume_stt_events():
        """Read STT events and publish / accumulate them."""
        try:
            async for event in stt_stream:
                if stop_event.is_set():
                    break

                elapsed = time.time() - session_start_time

                if event.type == SpeechEventType.FINAL_TRANSCRIPT:
                    text = event.alternatives[0].text if event.alternatives else ""
                    if not text.strip():
                        continue

                    # Parse speaker_id from the formatted text
                    # Speechmatics format: "S1: actual text here"
                    speaker_id = "unknown"
                    actual_text = text
                    if ": " in text:
                        parts = text.split(": ", 1)
                        if parts[0].startswith("S") or parts[0].startswith("speaker"):
                            speaker_id = parts[0].strip()
                            actual_text = parts[1].strip()

                    entry = {
                        "speaker": speaker_id,
                        "label": speaker_id,  # Doctor can relabel later
                        "text": actual_text,
                        "timestamp": round(elapsed, 2),
                        "is_final": True,
                    }
                    transcript.append(entry)

                    # Publish to frontend
                    try:
                        await ctx.room.local_participant.publish_data(
                            json.dumps(entry),
                            topic="scribe_transcript",
                        )
                    except Exception as exc:
                        log.error(f"[Scribe] publish transcript failed: {exc}")

                elif event.type == SpeechEventType.INTERIM_TRANSCRIPT:
                    text = event.alternatives[0].text if event.alternatives else ""
                    if not text.strip():
                        continue

                    # Parse speaker info from interim too
                    speaker_id = "unknown"
                    actual_text = text
                    if ": " in text:
                        parts = text.split(": ", 1)
                        if parts[0].startswith("S") or parts[0].startswith("speaker"):
                            speaker_id = parts[0].strip()
                            actual_text = parts[1].strip()

                    interim = {
                        "speaker": speaker_id,
                        "text": actual_text,
                        "timestamp": round(elapsed, 2),
                        "is_final": False,
                    }
                    try:
                        await ctx.room.local_participant.publish_data(
                            json.dumps(interim),
                            topic="scribe_interim",
                        )
                    except Exception as exc:
                        log.error(f"[Scribe] publish interim failed: {exc}")

        except Exception as exc:
            log.error(f"[Scribe] STT event processing error: {exc}")
        finally:
            await stt_stream.aclose()

    async def feed_audio():
        """Push audio frames into the STT stream."""
        try:
            async for audio_event in audio_stream:
                if stop_event.is_set():
                    break
                stt_stream.push_frame(audio_event.frame)
        except Exception as exc:
            log.error(f"[Scribe] Audio feed error: {exc}")
        finally:
            try:
                stt_stream.end_input()
            except RuntimeError:
                pass  # Stream already closed (e.g. STT service error)

    # Run audio feeding and STT consumption concurrently
    # return_exceptions=True prevents one task's error from cancelling the other
    await asyncio.gather(feed_audio(), consume_stt_events(), return_exceptions=True)


if __name__ == "__main__":
    agents.cli.run_app(server)
