import { NextRequest, NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { RoomServiceClient, type CreateOptions } from "livekit-server-sdk";

const LIVEKIT_URL = process.env.LIVEKIT_URL!;
const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY!;
const LIVEKIT_API_SECRET = process.env.LIVEKIT_API_SECRET!;

export async function POST(req: NextRequest) {
  if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
    return NextResponse.json(
      { error: "LiveKit credentials are not configured" },
      { status: 500 },
    );
  }

  const body = await req.json().catch(() => ({}));
  const { doctorId, doctorName, patientId, patientName } = body as {
    doctorId?: string;
    doctorName?: string;
    patientId?: string;
    patientName?: string;
  };

  // ── Room & participant identifiers ──────────────────────────────────────
  const roomName = `booking_${doctorId ?? "general"}_${Date.now()}`;
  const participantIdentity = `patient_${patientId ?? Date.now()}`;
  const participantDisplayName = patientName ?? "Patient";

  // Metadata that the Python agent reads from ctx.job.room.metadata
  const metadata = JSON.stringify({
    doctor_id: doctorId ?? null,
    doctor_name: doctorName ?? null,
    patient_id: patientId ?? null,
    patient_name: patientName ?? null,
  });

  // ── Create room with explicit agent dispatch ────────────────────────────
  // Convert wss:// URL to https:// for the REST API
  const httpUrl = LIVEKIT_URL.replace(/^wss:\/\//, "https://");

  const roomService = new RoomServiceClient(
    httpUrl,
    LIVEKIT_API_KEY,
    LIVEKIT_API_SECRET,
  );

  await roomService.createRoom({
    name: roomName,
    emptyTimeout: 60,
    departureTimeout: 30,
    metadata,
    agents: [{ agentName: "medprep-booking-agent" }],
  } as CreateOptions);

  // ── Generate participant access token ───────────────────────────────────
  const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: participantIdentity,
    name: participantDisplayName,
    ttl: "15m",
  });

  token.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
  });

  const jwt = await token.toJwt();

  return NextResponse.json({
    serverUrl: LIVEKIT_URL,
    roomName,
    participantName: participantDisplayName,
    participantToken: jwt,
  });
}
