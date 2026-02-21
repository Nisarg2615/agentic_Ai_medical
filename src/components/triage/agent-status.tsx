"use client";

import {
  useConnectionState,
  useRemoteParticipants,
} from "@livekit/components-react";
import { ConnectionState } from "livekit-client";
import { cn } from "@/lib/utils";

type AgentState = "connecting" | "waiting" | "listening" | "speaking";

function getAgentState(
  connectionState: ConnectionState,
  agentSpeaking: boolean,
): AgentState {
  if (connectionState !== ConnectionState.Connected) return "connecting";
  if (agentSpeaking) return "speaking";
  return "listening";
}

const STATE_CONFIG: Record<
  AgentState,
  { label: string; dot: string; pulse: boolean }
> = {
  connecting: {
    label: "Connecting…",
    dot: "bg-yellow-400",
    pulse: true,
  },
  waiting: {
    label: "Waiting for agent",
    dot: "bg-gray-400",
    pulse: false,
  },
  listening: {
    label: "Listening",
    dot: "bg-[--color-accent]",
    pulse: false,
  },
  speaking: {
    label: "Speaking",
    dot: "bg-[--color-primary]",
    pulse: true,
  },
};

export function AgentStatus() {
  const connectionState = useConnectionState();
  const remoteParticipants = useRemoteParticipants();

  // Detect if the agent participant is speaking via its audio track activity
  const agentParticipant = remoteParticipants.find(
    (p) =>
      p.isAgent ||
      p.identity.startsWith("agent_") ||
      p.identity.includes("medprep"),
  );
  const agentSpeaking = agentParticipant?.isSpeaking ?? false;

  const state = getAgentState(connectionState, agentSpeaking);
  const config = STATE_CONFIG[state];

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-border/60 shadow-sm w-fit">
      <span
        className={cn(
          "size-2 rounded-full",
          config.dot,
          config.pulse && "animate-pulse",
        )}
      />
      <span className="text-xs font-medium text-[--color-dark] tabular-nums">
        {config.label}
      </span>
    </div>
  );
}
