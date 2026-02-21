"use client";

import { useCallback, useMemo, useState } from "react";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useVoiceAssistant,
  BarVisualizer,
  useTranscriptions,
  VoiceAssistantControlBar,
  type AgentState,
} from "@livekit/components-react";
import "@livekit/components-styles";
import {
  Mic,
  Phone,
  PhoneOff,
  Loader2,
  MessageSquare,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

/* ─── Types ─────────────────────────────────────────────────────────────── */

interface ConnectionDetails {
  serverUrl: string;
  roomName: string;
  participantName: string;
  participantToken: string;
}

interface VoiceBookingChatProps {
  doctorId: string;
  doctorName: string;
  patientId?: string;
  patientName?: string;
  onBooked?: (appointmentId: string) => void;
}

/* ─── Main component: manages connection lifecycle ──────────────────────── */

export function VoiceBookingChat({
  doctorId,
  doctorName,
  patientId,
  patientName,
}: VoiceBookingChatProps) {
  const [connectionDetails, setConnectionDetails] =
    useState<ConnectionDetails | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(async () => {
    setIsConnecting(true);
    setError(null);
    try {
      const res = await fetch("/api/livekit-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ doctorId, doctorName, patientId, patientName }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to get connection token");
      }

      const details: ConnectionDetails = await res.json();
      setConnectionDetails(details);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection failed");
    } finally {
      setIsConnecting(false);
    }
  }, [doctorId, doctorName, patientId, patientName]);

  const disconnect = useCallback(() => {
    setConnectionDetails(null);
  }, []);

  return (
    <div className="flex flex-col h-full bg-white rounded-2xl border border-border/40 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border/40 bg-linear-to-r from-[--color-primary]/5 to-[--color-secondary]/5 shrink-0">
        <div className="flex size-8 items-center justify-center rounded-xl bg-[--color-primary]/10">
          <Volume2 className="size-4 text-[--color-primary]" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[--color-dark] leading-tight truncate">
            Voice Booking · Dr. {doctorName}
          </p>
          <p className="text-[11px] text-muted-foreground">
            AI voice assistant · multilingual
          </p>
        </div>
        {connectionDetails && (
          <div className="ml-auto flex items-center gap-1.5 text-[11px] text-green-600">
            <span className="relative flex size-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-green-500" />
            </span>
            Connected
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 flex flex-col">
        {connectionDetails ? (
          <LiveKitRoom
            token={connectionDetails.participantToken}
            serverUrl={connectionDetails.serverUrl}
            connect={true}
            audio={true}
            video={false}
            onDisconnected={disconnect}
            className="flex flex-col flex-1 min-h-0"
          >
            <VoiceSession onDisconnect={disconnect} />
          </LiveKitRoom>
        ) : (
          <IdleState
            isConnecting={isConnecting}
            error={error}
            onConnect={connect}
            doctorName={doctorName}
          />
        )}
      </div>
    </div>
  );
}

/* ─── Active voice session ──────────────────────────────────────────────── */

function VoiceSession({ onDisconnect }: { onDisconnect: () => void }) {
  const { state, audioTrack } = useVoiceAssistant();
  const rawSegments = useTranscriptions();

  // Derive chat-like messages from transcription segments
  const messages = useMemo(() => {
    return rawSegments
      .filter((seg) => seg.text.trim())
      .map((seg) => ({
        id: seg.streamInfo.id,
        role: seg.participantInfo.identity.startsWith("patient_")
          ? ("user" as const)
          : ("assistant" as const),
        text: seg.text,
      }));
  }, [rawSegments]);

  const agentStateLabel = (s: AgentState) => {
    switch (s) {
      case "listening":
        return "Listening…";
      case "thinking":
        return "Thinking…";
      case "speaking":
        return "Speaking…";
      default:
        return "Connecting…";
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Visualizer area */}
      <div className="flex flex-col items-center justify-center gap-3 py-6 px-4 shrink-0">
        <div className="relative w-full max-w-[200px] h-[80px]">
          {audioTrack ? (
            <BarVisualizer
              state={state}
              barCount={5}
              trackRef={audioTrack}
              className="h-full w-full"
              options={{
                minHeight: 8,
              }}
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="flex gap-1.5">
                {[24, 36, 28, 42, 32].map((h, i) => (
                  <div
                    key={i}
                    className="w-2 bg-[--color-primary]/20 rounded-full"
                    style={{ height: `${h}px` }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span
            className={`size-2 rounded-full ${
              state === "listening"
                ? "bg-green-500"
                : state === "speaking"
                  ? "bg-blue-500 animate-pulse"
                  : state === "thinking"
                    ? "bg-amber-500 animate-pulse"
                    : "bg-gray-300"
            }`}
          />
          {agentStateLabel(state)}
        </div>
      </div>

      {/* Transcript area */}
      <div className="flex-1 min-h-0 border-t border-border/30">
        <ScrollArea className="h-full px-4 py-3">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-8">
              <MessageSquare className="size-8 text-muted-foreground/30 mb-2" />
              <p className="text-xs text-muted-foreground">
                Conversation will appear here…
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {msg.role === "assistant" && (
                    <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[--color-primary]/10 mt-0.5">
                      <Volume2 className="size-3 text-[--color-primary]" />
                    </div>
                  )}
                  <div
                    className={`rounded-2xl px-3 py-2 text-sm max-w-[80%] ${
                      msg.role === "user"
                        ? "bg-[--color-primary] text-white rounded-br-md"
                        : "bg-muted/60 text-[--color-dark] rounded-bl-md"
                    }`}
                  >
                    {msg.text}
                  </div>
                  {msg.role === "user" && (
                    <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[--color-secondary]/10 mt-0.5">
                      <Mic className="size-3 text-[--color-secondary]" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-3 px-4 py-4 border-t border-border/30 shrink-0 bg-muted/20">
        <VoiceAssistantControlBar controls={{ leave: false }} />
        <Button
          variant="destructive"
          size="sm"
          className="rounded-full h-10 w-10 p-0"
          onClick={onDisconnect}
          title="End call"
        >
          <PhoneOff className="size-4" />
        </Button>
      </div>

      <RoomAudioRenderer />
    </div>
  );
}

/* ─── Idle / pre-connect state ──────────────────────────────────────────── */

function IdleState({
  isConnecting,
  error,
  onConnect,
  doctorName,
}: {
  isConnecting: boolean;
  error: string | null;
  onConnect: () => void;
  doctorName: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center flex-1 gap-4 p-6 text-center">
      <div className="flex size-16 items-center justify-center rounded-full bg-[--color-primary]/10">
        <Phone className="size-7 text-[--color-primary]" />
      </div>

      <div className="space-y-1">
        <p className="text-sm font-semibold text-[--color-dark]">
          Book with Dr. {doctorName}
        </p>
        <p className="text-xs text-muted-foreground max-w-[240px]">
          Start a voice call with our AI assistant to check availability and
          book your appointment. Speaks Hindi, English, and 30+ languages.
        </p>
      </div>

      {error && (
        <p className="text-xs text-red-500 bg-red-50 px-3 py-1.5 rounded-lg">
          {error}
        </p>
      )}

      <Button
        onClick={onConnect}
        disabled={isConnecting}
        className="rounded-full gap-2 bg-[--color-primary] hover:bg-[--color-primary]/90 text-white px-6"
      >
        {isConnecting ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Connecting…
          </>
        ) : (
          <>
            <Phone className="size-4" />
            Start Voice Call
          </>
        )}
      </Button>
    </div>
  );
}
