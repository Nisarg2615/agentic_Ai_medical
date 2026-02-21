"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  useRoomContext,
  useTranscriptions,
  useVoiceAssistant,
} from "@livekit/components-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

interface TranscriptEntry {
  id: string;
  speaker: "patient" | "agent";
  text: string;
  isFinal: boolean;
  timestamp: number;
}

export function TranscriptPanel() {
  const bottomRef = useRef<HTMLDivElement>(null);
  const room = useRoomContext();
  const localIdentity = room.localParticipant.identity;

  // Agent transcriptions via the voice assistant hook (TTS-aligned)
  const { agentTranscriptions } = useVoiceAssistant();

  // ALL transcriptions (user + agent) forwarded by the Agents SDK via lk.transcription
  const transcriptions = useTranscriptions();

  // Build user entries from transcriptions published under the local participant's identity
  const userEntries: TranscriptEntry[] = useMemo(
    () =>
      transcriptions
        .filter((t) => t.participantInfo.identity === localIdentity)
        .map((t) => ({
          id: t.streamInfo.id,
          speaker: "patient" as const,
          text: t.text,
          isFinal:
            t.streamInfo.attributes?.["lk.transcription_final"] !== "false",
          timestamp: t.streamInfo.timestamp,
        })),
    [transcriptions, localIdentity],
  );

  // Agent entries from useVoiceAssistant (provides better TTS-aligned segments)
  const agentEntries: TranscriptEntry[] = useMemo(
    () =>
      agentTranscriptions.map((seg) => ({
        id: seg.id,
        speaker: "agent" as const,
        text: seg.text,
        isFinal: seg.final,
        timestamp: seg.firstReceivedTime,
      })),
    [agentTranscriptions],
  );

  const entries = useMemo(
    () =>
      [...agentEntries, ...userEntries].sort(
        (a, b) => a.timestamp - b.timestamp,
      ),
    [agentEntries, userEntries],
  );

  // Auto-scroll to bottom whenever new transcription arrives
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [userEntries, agentTranscriptions]);

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-32 text-center">
        <p className="text-xs text-muted-foreground">
          Transcript will appear here once the session starts.
        </p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-56 pr-2">
      <div className="space-y-2 pb-2">
        {entries.map((entry) => (
          <div
            key={entry.id}
            className={cn(
              "flex gap-2",
              entry.speaker === "patient" ? "justify-end" : "justify-start",
            )}
          >
            {entry.speaker === "agent" && (
              <div className="size-5 rounded-full bg-[--color-primary]/10 flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-[9px] font-bold text-[--color-primary]">
                  AI
                </span>
              </div>
            )}
            <div
              className={cn(
                "max-w-[80%] rounded-2xl px-3 py-1.5 text-xs leading-relaxed",
                entry.speaker === "patient"
                  ? "bg-[--color-primary] text-white rounded-br-none"
                  : "bg-muted text-[--color-dark] rounded-bl-none",
                !entry.isFinal && "opacity-60 italic",
              )}
            >
              {entry.text}
            </div>
            {entry.speaker === "patient" && (
              <div className="size-5 rounded-full bg-[--color-secondary]/10 flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-[9px] font-bold text-[--color-secondary]">
                  You
                </span>
              </div>
            )}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </ScrollArea>
  );
}
