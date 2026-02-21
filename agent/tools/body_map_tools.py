"""
Body map tools — send pain location pins to the frontend via LiveKit data channel.
The frontend listens on topic 'pain_location' with useDataChannel.
"""

from __future__ import annotations

import json
import logging

from livekit import rtc


async def send_pain_location(
    room: rtc.Room,
    region: str,
    intensity: int,
    description: str,
) -> dict:
    """
    Publish a pain location pin to the frontend via the LiveKit data channel.

    Args:
        room:        The active LiveKit rtc.Room instance.
        region:      Anatomical region name, e.g. "head", "left-shoulder",
                     "upper-back".  Should match react-body-highlighter muscle names.
        intensity:   Pain intensity 1-10.
        description: Short patient-provided description of the pain.

    Returns a dict echoing back what was sent.
    """
    payload = json.dumps(
        {
            "region": region,
            "intensity": intensity,
            "description": description,
        }
    )
    try:
        await room.local_participant.publish_data(
            payload, topic="pain_location"
        )
        logging.info(f"[Triage] Published pain_location: {payload}")
    except Exception as exc:
        logging.error(f"[Triage] Failed to publish pain_location: {exc}")

    return {"region": region, "intensity": intensity, "description": description}
