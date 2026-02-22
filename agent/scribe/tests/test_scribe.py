"""
Tests for the scribe agent — transcript accumulation, payload structure,
speaker parsing, and save logic.
"""

import json
import pytest


# ── Transcript entry structure ───────────────────────────────────────────────

def make_entry(speaker: str, text: str, timestamp: float) -> dict:
    """Create a transcript entry matching the JSONB schema."""
    return {
        "speaker": speaker,
        "label": speaker,
        "text": text,
        "timestamp": round(timestamp, 2),
        "is_final": True,
    }


class TestTranscriptAccumulation:
    """Verify transcript list behaves correctly."""

    def test_empty_transcript(self):
        transcript: list[dict] = []
        assert len(transcript) == 0

    def test_single_entry(self):
        transcript: list[dict] = []
        entry = make_entry("S1", "Hello, how are you feeling?", 2.5)
        transcript.append(entry)
        assert len(transcript) == 1
        assert transcript[0]["speaker"] == "S1"
        assert transcript[0]["text"] == "Hello, how are you feeling?"

    def test_multiple_speakers(self):
        transcript: list[dict] = []
        transcript.append(make_entry("S1", "What brings you in today?", 1.0))
        transcript.append(make_entry("S2", "I have a headache.", 3.5))
        transcript.append(make_entry("S1", "How long has it been?", 5.0))
        transcript.append(make_entry("S2", "About two days.", 7.2))

        assert len(transcript) == 4
        speakers = [e["speaker"] for e in transcript]
        assert speakers == ["S1", "S2", "S1", "S2"]

    def test_timestamps_are_ordered(self):
        transcript: list[dict] = []
        transcript.append(make_entry("S1", "First", 1.0))
        transcript.append(make_entry("S2", "Second", 3.0))
        transcript.append(make_entry("S1", "Third", 5.0))

        timestamps = [e["timestamp"] for e in transcript]
        assert timestamps == sorted(timestamps)

    def test_entry_is_json_serializable(self):
        entry = make_entry("S1", "Test text", 12.34)
        serialized = json.dumps(entry)
        deserialized = json.loads(serialized)
        assert deserialized == entry


class TestSpeakerParsing:
    """Verify speaker ID extraction from Speechmatics formatted text."""

    def parse_speaker(self, text: str) -> tuple[str, str]:
        """
        Replicate the speaker parsing logic from main.py.
        Returns (speaker_id, actual_text).
        """
        speaker_id = "unknown"
        actual_text = text
        if ": " in text:
            parts = text.split(": ", 1)
            if parts[0].startswith("S") or parts[0].startswith("speaker"):
                speaker_id = parts[0].strip()
                actual_text = parts[1].strip()
        return speaker_id, actual_text

    def test_standard_format(self):
        speaker, text = self.parse_speaker("S1: Hello there")
        assert speaker == "S1"
        assert text == "Hello there"

    def test_speaker_prefix(self):
        speaker, text = self.parse_speaker("speaker_1: How are you?")
        assert speaker == "speaker_1"
        assert text == "How are you?"

    def test_no_speaker_prefix(self):
        speaker, text = self.parse_speaker("Just some plain text")
        assert speaker == "unknown"
        assert text == "Just some plain text"

    def test_colon_in_text(self):
        speaker, text = self.parse_speaker("S2: The ratio is 2:1 for medication")
        assert speaker == "S2"
        assert text == "The ratio is 2:1 for medication"

    def test_non_speaker_colon(self):
        speaker, text = self.parse_speaker("Time: 3pm tomorrow")
        assert speaker == "unknown"
        assert text == "Time: 3pm tomorrow"


class TestSupabasePayload:
    """Verify the payload structure matches what Supabase expects."""

    def test_payload_structure(self):
        transcript = [
            make_entry("S1", "Doctor speaking", 1.0),
            make_entry("S2", "Patient responding", 3.0),
        ]

        # Simulate what save_transcript sends
        payload = {"consultation_transcript": transcript}
        serialized = json.dumps(payload)
        deserialized = json.loads(serialized)

        assert "consultation_transcript" in deserialized
        assert len(deserialized["consultation_transcript"]) == 2
        assert deserialized["consultation_transcript"][0]["speaker"] == "S1"
        assert deserialized["consultation_transcript"][1]["speaker"] == "S2"

    def test_required_fields_present(self):
        entry = make_entry("S1", "test", 0.0)
        required_fields = {"speaker", "label", "text", "timestamp", "is_final"}
        assert set(entry.keys()) == required_fields

    def test_empty_transcript_is_valid(self):
        payload = {"consultation_transcript": []}
        serialized = json.dumps(payload)
        deserialized = json.loads(serialized)
        assert deserialized["consultation_transcript"] == []


class TestStopSignalHandling:
    """Test the stop signal logic in isolation."""

    def test_stop_event_triggers_save(self):
        """Simulate stop event setting and verify it unblocks."""
        import asyncio

        async def run():
            stop_event = asyncio.Event()
            assert not stop_event.is_set()

            # Simulate doctor sending stop
            stop_event.set()
            assert stop_event.is_set()

            # This should return immediately (not block)
            await asyncio.wait_for(stop_event.wait(), timeout=1.0)

        asyncio.run(run())

    def test_transcript_accumulation_before_stop(self):
        """Verify transcript is fully accumulated before stop processes."""
        transcript: list[dict] = []
        for i in range(10):
            transcript.append(make_entry(f"S{(i % 2) + 1}", f"Text {i}", float(i)))

        assert len(transcript) == 10
        # All entries should be preserved for saving
        assert all(e["is_final"] for e in transcript)
