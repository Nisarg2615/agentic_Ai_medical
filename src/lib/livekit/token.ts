import {
  AccessToken,
  AgentDispatchClient,
  RoomServiceClient,
} from "livekit-server-sdk";

const LIVEKIT_URL = process.env.LIVEKIT_URL!;
const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY!;
const LIVEKIT_API_SECRET = process.env.LIVEKIT_API_SECRET!;

interface TriageTokenOptions {
  appointmentId: string;
  patientId: string;
  doctorId: string;
  patientName?: string;
}

export interface TriageTokenResult {
  token: string;
  serverUrl: string;
  roomName: string;
}

/**
 * Generate a LiveKit room + participant token for a triage session.
 * Called server-side from the triage page — avoids an extra HTTP round-trip.
 */
export async function createTriageToken({
  appointmentId,
  patientId,
  doctorId,
  patientName,
}: TriageTokenOptions): Promise<TriageTokenResult> {
  if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
    throw new Error("LiveKit credentials are not configured");
  }

  const roomName = `triage-${appointmentId}`;
  const participantIdentity = `patient_${patientId}`;
  const participantDisplayName = patientName ?? "Patient";

  const metadata = JSON.stringify({
    appointment_id: appointmentId,
    patient_id: patientId,
    doctor_id: doctorId,
    patient_name: patientName ?? null,
  });

  const httpUrl = LIVEKIT_URL.replace(/^wss:\/\//, "https://");
  const roomService = new RoomServiceClient(
    httpUrl,
    LIVEKIT_API_KEY,
    LIVEKIT_API_SECRET,
  );

  // Create the room (idempotent — safe to call if it already exists)
  await roomService.createRoom({
    name: roomName,
    emptyTimeout: 300,
    departureTimeout: 60,
    metadata,
  });

  // Explicitly dispatch the triage agent to this room
  const agentDispatch = new AgentDispatchClient(
    httpUrl,
    LIVEKIT_API_KEY,
    LIVEKIT_API_SECRET,
  );
  await agentDispatch.createDispatch(roomName, "medprep-agent", {
    metadata,
  });

  const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: participantIdentity,
    name: participantDisplayName,
    ttl: "60m",
  });

  at.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  return {
    token: await at.toJwt(),
    serverUrl: LIVEKIT_URL,
    roomName,
  };
}
