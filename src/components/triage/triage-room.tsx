"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useDataChannel,
  VideoTrack,
  useTracks,
} from "@livekit/components-react";
import { Track } from "livekit-client";
import { Phone, PhoneOff, AlertCircle, CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { AgentStatus } from "@/components/triage/agent-status";
import { TranscriptPanel } from "@/components/triage/transcript-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface TriageRoomProps {
  token: string;
  serverUrl: string;
  roomName: string;
  appointmentId: string;
  patientName?: string;
}

// ── Inner component (must live inside LiveKitRoom) ────────────────────────────

interface TriageCompletePayload {
  appointment_id?: string;
  urgency?: "routine" | "urgent" | "emergency";
}

const URGENCY_CONFIG = {
  routine: {
    label: "Routine",
    color: "bg-green-100 text-green-700 border-green-200",
  },
  urgent: {
    label: "Urgent",
    color: "bg-yellow-100 text-yellow-700 border-yellow-200",
  },
  emergency: {
    label: "Emergency",
    color: "bg-red-100 text-red-700 border-red-200",
  },
} as const;

function TriageRoomInner({
  appointmentId,
  patientName,
  onEnd,
}: {
  appointmentId: string;
  patientName?: string;
  onEnd: () => void;
}) {
  const router = useRouter();
  const [completed, setCompleted] = useState<TriageCompletePayload | null>(
    null,
  );

  // Get the local camera track for the patient preview
  const cameraTracks = useTracks([Track.Source.Camera]);
  const localCameraTrack = cameraTracks.find((t) => t.participant.isLocal);

  // Listen for triage_complete signal from the agent
  useDataChannel("triage_complete", (msg) => {
    try {
      const data = JSON.parse(
        typeof msg.payload === "string"
          ? msg.payload
          : new TextDecoder().decode(msg.payload),
      ) as TriageCompletePayload;
      setCompleted(data);
    } catch {
      // ignore malformed
    }
  });

  const handleEnd = useCallback(async () => {
    // Mark as triage_in_progress ended if user disconnects early
    onEnd();
    router.push("/patient/appointments");
  }, [onEnd, router]);

  const handleViewResults = useCallback(() => {
    router.push("/patient/appointments");
  }, [router]);

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-xl font-bold text-[--color-dark]">
            AI Pre-Consultation
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {patientName ? `Session for ${patientName}` : "Triage session"} ·{" "}
            Room:{" "}
            <span className="font-mono">{appointmentId.slice(0, 8)}…</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <AgentStatus />
          <Button
            variant="destructive"
            size="sm"
            className="gap-1.5"
            onClick={handleEnd}
          >
            <PhoneOff className="size-3.5" />
            End
          </Button>
        </div>
      </div>

      {/* ── Triage Complete Banner ───────────────────────────────────────── */}
      {completed && (
        <div className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3">
          <CheckCircle2 className="size-4 text-green-600 mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-green-800">
              Triage complete!
            </p>
            <p className="text-xs text-green-700 mt-0.5">
              Your clinical summary has been saved and shared with your doctor.
              {completed.urgency && (
                <>
                  {" "}
                  Urgency:{" "}
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-xs ml-1",
                      URGENCY_CONFIG[completed.urgency]?.color,
                    )}
                  >
                    {URGENCY_CONFIG[completed.urgency]?.label}
                  </Badge>
                </>
              )}
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={handleViewResults}>
            View appointments
          </Button>
        </div>
      )}

      {/* ── Main Layout ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 flex-1 min-h-0">
        {/* Left column: Video */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          {/* Patient camera preview */}
          <Card className="overflow-hidden border-border/60">
            <CardContent className="p-0 relative aspect-video bg-[--color-dark] rounded-xl overflow-hidden">
              {localCameraTrack ? (
                <VideoTrack
                  trackRef={localCameraTrack}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center h-full gap-2">
                  <div className="size-10 rounded-full bg-white/10 flex items-center justify-center">
                    <Phone className="size-5 text-white/60" />
                  </div>
                  <p className="text-xs text-white/50">Camera preview</p>
                </div>
              )}

              {/* Camera permission hint */}
              <div className="absolute bottom-2 left-2">
                <span className="text-[10px] text-white/60 bg-black/30 rounded px-1.5 py-0.5">
                  Your camera (shared with AI)
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Session tips */}
          {!completed && (
            <Card className="border-[--color-primary]/20 bg-[--color-primary]/5">
              <CardContent className="px-4 py-3 space-y-1.5">
                <p className="text-xs font-semibold text-[--color-primary]">
                  Tips for a better triage
                </p>
                <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                  <li>Speak clearly and describe your symptoms in detail</li>
                  <li>Show the AI the affected area on camera when asked</li>
                  <li>Mention all current medications and allergies</li>
                </ul>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right column: Transcript */}
        <div className="lg:col-span-3 flex flex-col">
          <Card className="border-border/60 flex-1">
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold text-[--color-dark]">
                Live Transcript
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3 h-[calc(100%-3.5rem)] overflow-hidden">
              <TranscriptPanel />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* LiveKit audio renderer — plays agent TTS through browser speakers */}
      <RoomAudioRenderer />
    </div>
  );
}

// ── Outer component — handles connection setup ─────────────────────────────

export function TriageRoom({
  token,
  serverUrl,
  roomName,
  appointmentId,
  patientName,
}: TriageRoomProps) {
  const [disconnected, setDisconnected] = useState(false);
  const router = useRouter();

  const handleDisconnect = useCallback(() => {
    setDisconnected(true);
  }, []);

  if (disconnected) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
        <div className="size-12 rounded-2xl bg-muted flex items-center justify-center">
          <AlertCircle className="size-6 text-muted-foreground" />
        </div>
        <div>
          <p className="font-semibold text-[--color-dark]">Session ended</p>
          <p className="text-sm text-muted-foreground mt-1">
            Your triage session has been saved.
          </p>
        </div>
        <Button onClick={() => router.push("/patient/appointments")}>
          View appointments
        </Button>
      </div>
    );
  }

  return (
    <LiveKitRoom
      serverUrl={serverUrl}
      token={token}
      connect={true}
      video={true}
      audio={true}
      onDisconnected={handleDisconnect}
      className="h-full"
    >
      <TriageRoomInner
        appointmentId={appointmentId}
        patientName={patientName}
        onEnd={handleDisconnect}
      />
    </LiveKitRoom>
  );
}
