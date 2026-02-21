"""
Clinical summary generator — calls GPT-4o to produce a SOAP-formatted note
from the structured triage data collected during the voice interview.
"""

from __future__ import annotations

import os
from typing import Any

from openai import AsyncOpenAI


_SOAP_SYSTEM_PROMPT = """\
You are a medical scribe. Given structured triage interview data including visual
observations made by the AI during a video consultation, produce a concise
SOAP-formatted clinical note (Subjective, Objective, Assessment, Plan).

Rules:
- Use plain clinical language. No fluff.
- S (Subjective): chief complaint, symptoms, duration, pain scale, patient history.
- O (Objective): visually observed findings from the video consultation — swelling,
  redness, discolouration, restricted range of motion, asymmetry, skin changes,
  visible wounds, posture abnormalities. If no visual findings were noted, state "No
  significant visual findings on video examination."
- A (Assessment): differential considerations based on reported symptoms and visual findings.
- P (Plan): recommended next steps for the doctor (e.g. "Physical exam of left knee",
  "Consider X-ray", "Review medication list").
- Keep the whole note under 300 words.
- DO NOT invent vital signs, diagnoses, or prescriptions.
"""


async def generate_soap_note(notes: dict[str, Any]) -> str:
    """
    Generate a SOAP clinical summary from collected triage notes.

    Args:
        notes: Dictionary with keys matching triage_records columns:
               chief_complaint, symptoms, pain_locations, pain_scale,
               duration_of_symptoms, medications_taken, allergies_reported,
               follow_up_questions.

    Returns:
        SOAP-formatted note as a plain string.
    """
    client = AsyncOpenAI(
        api_key=os.environ["OPENAI_API_KEY"],
        base_url="https://ai-gateway.vercel.sh/v1",
    )

    user_content = f"""
Triage Data:
- Chief Complaint: {notes.get('chief_complaint', 'Not provided')}
- Symptoms: {notes.get('symptoms', [])}
- Pain Scale (1-10): {notes.get('pain_scale', 'Not provided')}
- Duration of Symptoms: {notes.get('duration_of_symptoms', 'Not provided')}
- Current Medications: {notes.get('medications_taken', [])}
- Allergies: {notes.get('allergies_reported', [])}
- Follow-up Questions/Answers: {notes.get('follow_up_questions', [])}

Visual Observations (from video consultation):
{notes.get('extra_notes', 'No visual observations recorded.')}
"""

    response = await client.chat.completions.create(
        model="gpt-4o",
        messages=[
            {"role": "system", "content": _SOAP_SYSTEM_PROMPT},
            {"role": "user", "content": user_content},
        ],
        temperature=0.2,
        max_tokens=400,
    )

    return response.choices[0].message.content or ""
