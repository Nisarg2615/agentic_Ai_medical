"""
Tests for the MedPrep booking voice agent.
Verifies agent construction, tool definitions, and parameter handling.
"""

from __future__ import annotations

import pytest
from agents.booking_agent import BookingAgent


class TestBookingAgentInit:
    """Tests that the BookingAgent initialises correctly."""

    def test_default_init(self):
        agent = BookingAgent()
        assert agent._doctor_id is None
        assert agent._patient_id is None
        assert "MedPrep AI" in agent.instructions

    def test_init_with_doctor(self):
        agent = BookingAgent(doctor_id="doc-123", doctor_name="Smith")
        assert agent._doctor_id == "doc-123"
        assert "Dr. Smith" in agent.instructions
        assert "doc-123" in agent.instructions

    def test_init_with_patient(self):
        agent = BookingAgent(patient_id="pat-456")
        assert agent._patient_id == "pat-456"
        assert "pat-456" in agent.instructions

    def test_multilingual_instruction(self):
        agent = BookingAgent()
        assert "Hindi" in agent.instructions or "हिन्दी" in agent.instructions
        assert "SAME LANGUAGE" in agent.instructions

    def test_no_markdown_instruction(self):
        agent = BookingAgent()
        assert "emoji" in agent.instructions.lower() or "asterisk" in agent.instructions.lower()


class TestBookingAgentTools:
    """Tests that the agent exposes the correct tools."""

    def test_has_check_availability_tool(self):
        assert hasattr(BookingAgent, "check_availability")

    def test_has_book_appointment_tool(self):
        assert hasattr(BookingAgent, "book_appointment")


class TestBookingToolsModule:
    """Tests for the tools/booking_tools.py helper functions."""

    def test_check_availability_importable(self):
        from tools.booking_tools import check_availability
        assert callable(check_availability)

    def test_book_appointment_importable(self):
        from tools.booking_tools import book_appointment
        assert callable(book_appointment)
