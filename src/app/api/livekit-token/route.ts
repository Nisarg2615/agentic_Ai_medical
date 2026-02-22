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
  const {
    mode = "booking",
    doctorId,
    doctorName,
    patientId,
    patientName,
    appointmentId,
    doctorIdForTriage,
    language,
  } = body as {
    mode?: "booking" | "triage" | "scribe";
    doctorId?: string;
    doctorName?: string;
    patientId?: string;
    patientName?: string;
    // triage / scribe fields
    appointmentId?: string;
    doctorIdForTriage?: string;
    language?: string; // scribe STT language, e.g. "hi", "ta", "te", "en"
  };

  const httpUrl = LIVEKIT_URL.replace(/^wss:\/\//, "https://");
  const roomService = new RoomServiceClient(
    httpUrl,
    LIVEKIT_API_KEY,
    LIVEKIT_API_SECRET,
  );

  // ── Triage mode ───────────────────────────────────────────────────────────
  if (mode === "triage") {
    if (!appointmentId) {
      return NextResponse.json(
        { error: "appointmentId is required for triage mode" },
        { status: 400 },
      );
    }

    const roomName = `triage-${appointmentId}`;
    const participantIdentity = `patient_${patientId ?? Date.now()}`;
    const participantDisplayName = patientName ?? "Patient";

    const metadata = JSON.stringify({
      appointment_id: appointmentId,
      patient_id: patientId ?? null,
      doctor_id: doctorIdForTriage ?? null,
      patient_name: patientName ?? null,
    });

    await roomService.createRoom({
      name: roomName,
      emptyTimeout: 300, // 5 min — triage sessions can run long
      departureTimeout: 60,
      metadata,
      agents: [{ agentName: "medprep-agent" }],
    } as CreateOptions);

    const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
      identity: participantIdentity,
      name: participantDisplayName,
      ttl: "60m", // Triage can take up to 60 min
    });

    token.addGrant({
      room: roomName,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    return NextResponse.json({
      serverUrl: LIVEKIT_URL,
      roomName,
      participantName: participantDisplayName,
      participantToken: await token.toJwt(),
    });
  }

  // ── Scribe mode ──────────────────────────────────────────────────────────
  if (mode === "scribe") {
    if (!appointmentId) {
      return NextResponse.json(
        { error: "appointmentId is required for scribe mode" },
        { status: 400 },
      );
    }

    const roomName = `scribe-${appointmentId}`;
    const participantIdentity = `doctor_${doctorId ?? Date.now()}`;
    const participantDisplayName = doctorName ?? "Doctor";

    const metadata = JSON.stringify({
      appointment_id: appointmentId,
      doctor_id: doctorId ?? null,
      patient_id: patientId ?? null,
      language: language ?? "hi", // default: Hindi handles Hindi+English code-switching
    });

    await roomService.createRoom({
      name: roomName,
      emptyTimeout: 3600, // 1 hour — consultations can be long
      departureTimeout: 60,
      metadata,
      agents: [{ agentName: "scribe-agent" }],
    } as CreateOptions);

    const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
      identity: participantIdentity,
      name: participantDisplayName,
      ttl: "120m",
    });

    token.addGrant({
      room: roomName,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    return NextResponse.json({
      serverUrl: LIVEKIT_URL,
      roomName,
      participantName: participantDisplayName,
      participantToken: await token.toJwt(),
    });
  }

  // ── Booking mode (default) ────────────────────────────────────────────────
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

  await roomService.createRoom({
    name: roomName,
    emptyTimeout: 60,
    departureTimeout: 30,
    metadata,
    agents: [{ agentName: "medprep-agent" }],
  } as CreateOptions);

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
