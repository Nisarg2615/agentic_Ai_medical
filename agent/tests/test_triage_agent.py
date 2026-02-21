"""
Tests for the MedPrep AI Triage Agent.
Verifies agent construction, tool availability, and prompt requirements.
"""

from __future__ import annotations

import pytest
from agents.triage_agent import TriageAgent


class TestTriageAgentInit:
    """Tests that TriageAgent initialises correctly in all scenarios."""

    def test_default_init(self):
        agent = TriageAgent()
        assert agent._appointment_id is None
        assert agent._patient_id is None
        assert agent._doctor_id is None
        assert agent._patient_name is None
        assert agent._notes == {}
        assert agent._latest_frame is None
        assert agent._video_stream is None
        assert agent._tasks == []

    def test_init_with_all_context(self):
        agent = TriageAgent(
            appointment_id="appt-123",
            patient_id="pat-456",
            doctor_id="doc-789",
            patient_name="Priya Sharma",
            room_name="triage-appt-123",
        )
        assert agent._appointment_id == "appt-123"
        assert agent._patient_id == "pat-456"
        assert agent._doctor_id == "doc-789"
        assert agent._patient_name == "Priya Sharma"
        assert agent._room_name == "triage-appt-123"

    def test_patient_name_inlined_in_instructions(self):
        agent = TriageAgent(patient_name="Ravi Kumar")
        assert "Ravi Kumar" in agent.instructions

    def test_instructions_cover_all_7_steps(self):
        agent = TriageAgent()
        for step_n in ["STEP 1", "STEP 2", "STEP 3", "STEP 4", "STEP 5", "STEP 6", "STEP 7"]:
            assert step_n in agent.instructions, f"Missing {step_n} from instructions"

    def test_instructions_mention_urgency_levels(self):
        agent = TriageAgent()
        assert "emergency" in agent.instructions
        assert "urgent" in agent.instructions
        assert "routine" in agent.instructions

    def test_instructions_no_markdown_rule(self):
        agent = TriageAgent()
        # The prompt should instruct against markdown in responses
        assert "markdown" in agent.instructions.lower() or "asterisk" in agent.instructions.lower()

    def test_instructions_mention_voice_brevity(self):
        agent = TriageAgent()
        # Prompt must remind the agent to keep responses short for voice
        assert "voice" in agent.instructions.lower() or "short" in agent.instructions.lower()


class TestTriageAgentTools:
    """Tests that the expected @function_tool methods are present."""

    def test_has_mark_pain_location_tool(self):
        assert hasattr(TriageAgent, "mark_pain_location"), "mark_pain_location tool missing"

    def test_has_save_triage_notes_tool(self):
        assert hasattr(TriageAgent, "save_triage_notes"), "save_triage_notes tool missing"

    def test_has_generate_clinical_summary_tool(self):
        assert hasattr(TriageAgent, "generate_clinical_summary"), (
            "generate_clinical_summary tool missing"
        )

    def test_has_complete_triage_tool(self):
        assert hasattr(TriageAgent, "complete_triage"), "complete_triage tool missing"

    def test_all_tools_are_callable(self):
        for tool_name in (
            "mark_pain_location",
            "save_triage_notes",
            "generate_clinical_summary",
            "complete_triage",
        ):
            fn = getattr(TriageAgent, tool_name)
            assert callable(fn), f"{tool_name} is not callable"


class TestSupabaseToolsModule:
    """Tests that supabase_tools exports the correct helpers."""

    def test_save_triage_record_importable(self):
        from tools.supabase_tools import save_triage_record
        assert callable(save_triage_record)

    def test_update_appointment_status_importable(self):
        from tools.supabase_tools import update_appointment_status
        assert callable(update_appointment_status)


class TestBodyMapToolsModule:
    """Tests that body_map_tools exports the correct helper."""

    def test_send_pain_location_importable(self):
        from tools.body_map_tools import send_pain_location
        assert callable(send_pain_location)


class TestSummaryToolsModule:
    """Tests that summary_tools exports the correct helper."""

    def test_generate_soap_note_importable(self):
        from tools.summary_tools import generate_soap_note
        assert callable(generate_soap_note)


class TestTriageAgentNotesAccumulation:
    """Tests that the agent's internal note state behaves correctly."""

    def test_pain_locations_start_empty(self):
        agent = TriageAgent(appointment_id="a", patient_id="p", doctor_id="d")
        assert agent._notes.get("pain_locations", []) == []

    def test_notes_dict_is_independent_per_instance(self):
        agent1 = TriageAgent()
        agent2 = TriageAgent()
        agent1._notes["chief_complaint"] = "knee pain"
        assert "chief_complaint" not in agent2._notes
