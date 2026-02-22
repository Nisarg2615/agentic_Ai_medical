"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useConnectionState,
  useDataChannel,
  useRoomContext,
} from "@livekit/components-react";
import { ConnectionState } from "livekit-client";
import {
  Mic,
  MicOff,
  Square,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Languages,
  Clock,
  Stethoscope,
  RefreshCw,
} from "lucide-react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

// ── Types ───────────────────────────────────────────────────────────────────

interface TranscriptEntry {
  speaker: string;
  label: string;
  text: string;
  timestamp: number;
  is_final: boolean;
}

interface ScribePanelProps {
  appointmentId: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  patientName: string;
  existingTranscript?: TranscriptEntry[] | null;
  existingAnalysis?: string | null;
}

type ScribeState =
  | "idle"
  | "connecting"
  | "scribing"
  | "saving"
  | "done"
  | "error";

// ── Speaker colors ──────────────────────────────────────────────────────────

const SPEAKER_COLORS: Record<
  string,
  { bg: string; text: string; border: string }
> = {
  S1: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
  S2: {
    bg: "bg-violet-50",
    text: "text-violet-700",
    border: "border-violet-200",
  },
  S3: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" },
  unknown: {
    bg: "bg-slate-50",
    text: "text-slate-600",
    border: "border-slate-200",
  },
};

function getSpeakerColor(speaker: string) {
  return SPEAKER_COLORS[speaker] ?? SPEAKER_COLORS.unknown;
}

function formatTimestamp(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// ── Inner component (lives inside LiveKitRoom) ──────────────────────────────

function ScribeActive({
  appointmentId,
  onStopped,
}: {
  appointmentId: string;
  patientName: string;
  onStopped: (transcript: TranscriptEntry[]) => void;
}) {
  const room = useRoomContext();
  const connectionState = useConnectionState();
  const [entries, setEntries] = useState<TranscriptEntry[]>([]);
  const [interim, setInterim] = useState<TranscriptEntry | null>(null);
  const [isStopping, setIsStopping] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const entriesRef = useRef<TranscriptEntry[]>([]);
  const startTimeRef = useRef(0);

  // Initialize start time on mount
  useEffect(() => {
    startTimeRef.current = Date.now();
  }, []);

  // Keep ref in sync
  useEffect(() => {
    entriesRef.current = entries;
  }, [entries]);

  // Elapsed time ticker
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Listen for final transcripts
  useDataChannel("scribe_transcript", (msg) => {
    try {
      const data = JSON.parse(
        typeof msg.payload === "string"
          ? msg.payload
          : new TextDecoder().decode(msg.payload),
      ) as TranscriptEntry;
      setEntries((prev) => [...prev, { ...data, is_final: true }]);
      setInterim(null);
    } catch {
      // ignore malformed
    }
  });

  // Listen for interim transcripts
  useDataChannel("scribe_interim", (msg) => {
    try {
      const data = JSON.parse(
        typeof msg.payload === "string"
          ? msg.payload
          : new TextDecoder().decode(msg.payload),
      ) as TranscriptEntry;
      setInterim(data);
    } catch {
      // ignore malformed
    }
  });

  // Listen for save confirmation from agent
  useDataChannel("scribe_saved", (msg) => {
    try {
      const data = JSON.parse(
        typeof msg.payload === "string"
          ? msg.payload
          : new TextDecoder().decode(msg.payload),
      ) as { status: string };
      if (data.status === "saved" || data.status === "empty") {
        onStopped(entriesRef.current);
      }
    } catch {
      // Fallback: still complete
      onStopped(entriesRef.current);
    }
  });

  // Auto-scroll — scroll inside the container, not the page
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [entries, interim]);

  const handleStop = useCallback(async () => {
    setIsStopping(true);
    try {
      // Send stop signal to agent
      const encoder = new TextEncoder();
      await room.localParticipant.publishData(encoder.encode("stop"), {
        topic: "scribe_stop",
      });

      // Also call the fallback save API in case the agent doesn't respond
      setTimeout(async () => {
        if (entriesRef.current.length > 0) {
          try {
            await fetch("/api/scribe/save", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                appointmentId,
                transcript: entriesRef.current,
              }),
            });
          } catch {
            // Best effort
          }
        }
        // If agent hasn't responded in 5s, complete anyway
        onStopped(entriesRef.current);
      }, 5000);
    } catch {
      onStopped(entriesRef.current);
    }
  }, [room, appointmentId, onStopped]);

  const isConnected = connectionState === ConnectionState.Connected;

  return (
    <div className="space-y-3">
      {/* Status bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div
              className={cn(
                "size-2.5 rounded-full",
                isConnected
                  ? "bg-red-500 animate-pulse"
                  : "bg-yellow-400 animate-pulse",
              )}
            />
            <span className="text-xs font-medium text-muted-foreground">
              {isConnected ? "Recording" : "Connecting…"}
            </span>
          </div>

          <Badge variant="outline" className="text-[10px] gap-1 font-mono">
            <Clock className="size-3" />
            {formatTimestamp(elapsedSeconds)}
          </Badge>

          <Badge variant="outline" className="text-[10px] gap-1">
            <Mic className="size-3" />
            {entries.length} segments
          </Badge>
        </div>

        <Button
          variant="destructive"
          size="sm"
          className="gap-1.5"
          onClick={handleStop}
          disabled={isStopping}
        >
          {isStopping ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              Saving…
            </>
          ) : (
            <>
              <Square className="size-3.5" />
              Stop Scribing
            </>
          )}
        </Button>
      </div>

      {/* Transcript display */}
      <div
        ref={scrollRef}
        className="h-75 overflow-y-auto rounded-xl border border-border/40 bg-slate-50/50 p-3"
      >
        <div className="space-y-2 pb-2">
          {entries.length === 0 && !interim && (
            <div className="flex flex-col items-center justify-center h-48 text-center">
              <Mic className="size-8 text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">
                Start speaking — the transcript will appear here.
              </p>
              <p className="text-xs text-muted-foreground/60 mt-1">
                Speaker changes are detected automatically.
              </p>
            </div>
          )}

          {entries.map((entry, i) => {
            const color = getSpeakerColor(entry.speaker);
            return (
              <div
                key={`${entry.timestamp}-${i}`}
                className="flex gap-2 items-start"
              >
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[9px] font-semibold rounded-full px-2 py-0.5 shrink-0 mt-0.5",
                    color.bg,
                    color.text,
                    color.border,
                  )}
                >
                  {entry.label || entry.speaker}
                </Badge>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[--color-dark] leading-relaxed">
                    {entry.text}
                  </p>
                </div>
                <span className="text-[10px] text-muted-foreground/50 font-mono shrink-0 mt-0.5">
                  {formatTimestamp(entry.timestamp)}
                </span>
              </div>
            );
          })}

          {/* Interim (live preview) */}
          {interim && interim.text && (
            <div className="flex gap-2 items-start opacity-50">
              <Badge
                variant="outline"
                className={cn(
                  "text-[9px] font-semibold rounded-full px-2 py-0.5 shrink-0 mt-0.5",
                  getSpeakerColor(interim.speaker).bg,
                  getSpeakerColor(interim.speaker).text,
                  getSpeakerColor(interim.speaker).border,
                )}
              >
                {interim.speaker}
              </Badge>
              <p className="text-sm text-muted-foreground italic leading-relaxed">
                {interim.text}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Saved transcript viewer ─────────────────────────────────────────────────

function SavedTranscriptView({
  transcript,
}: {
  transcript: TranscriptEntry[];
  patientName: string;
}) {
  const [speakerLabels, setSpeakerLabels] = useState<Record<string, string>>(
    () => {
      // Detect unique speakers and create default labels
      const speakers = [...new Set(transcript.map((e) => e.speaker))];
      const labels: Record<string, string> = {};
      speakers.forEach((s, i) => {
        // If labels were already assigned (from a previous save), preserve them
        const existing = transcript.find(
          (e) => e.speaker === s && e.label !== s,
        );
        labels[s] =
          existing?.label ??
          (i === 0 ? "Doctor" : i === 1 ? "Patient" : `Speaker ${i + 1}`);
      });
      return labels;
    },
  );

  const uniqueSpeakers = [...new Set(transcript.map((e) => e.speaker))];

  return (
    <div className="space-y-3">
      {/* Speaker label assignment */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-xs font-medium text-muted-foreground">
          Speaker labels:
        </span>
        {uniqueSpeakers.map((speaker) => {
          const color = getSpeakerColor(speaker);
          return (
            <div key={speaker} className="flex items-center gap-1.5">
              <Badge
                variant="outline"
                className={cn(
                  "text-[9px] rounded-full px-2 py-0.5",
                  color.bg,
                  color.text,
                  color.border,
                )}
              >
                {speaker}
              </Badge>
              <Select
                value={speakerLabels[speaker] ?? speaker}
                onValueChange={(val) =>
                  setSpeakerLabels((prev) => ({ ...prev, [speaker]: val }))
                }
              >
                <SelectTrigger className="h-7 text-xs w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Doctor">Doctor</SelectItem>
                  <SelectItem value="Patient">Patient</SelectItem>
                  <SelectItem value={`Speaker ${speaker}`}>
                    Speaker {speaker}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          );
        })}
      </div>

      {/* Transcript */}
      <ScrollArea className="h-62.5 rounded-xl border border-border/40 bg-slate-50/50 p-3">
        <div className="space-y-2">
          {transcript.map((entry, i) => {
            const color = getSpeakerColor(entry.speaker);
            const label = speakerLabels[entry.speaker] ?? entry.speaker;
            return (
              <div
                key={`${entry.timestamp}-${i}`}
                className="flex gap-2 items-start"
              >
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[9px] font-semibold rounded-full px-2 py-0.5 shrink-0 mt-0.5",
                    color.bg,
                    color.text,
                    color.border,
                  )}
                >
                  {label}
                </Badge>
                <p className="text-sm text-[--color-dark] flex-1 leading-relaxed">
                  {entry.text}
                </p>
                <span className="text-[10px] text-muted-foreground/50 font-mono shrink-0 mt-0.5">
                  {formatTimestamp(entry.timestamp)}
                </span>
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}

// ── Main ScribePanel ────────────────────────────────────────────────────────

export function ScribePanel({
  appointmentId,
  patientId,
  doctorId,
  doctorName,
  patientName,
  existingTranscript,
  existingAnalysis,
}: ScribePanelProps) {
  const [state, setState] = useState<ScribeState>(
    existingTranscript && existingTranscript.length > 0 ? "done" : "idle",
  );
  const [token, setToken] = useState<string | null>(null);
  const [serverUrl, setServerUrl] = useState<string | null>(null);
  const [savedTranscript, setSavedTranscript] = useState<TranscriptEntry[]>(
    existingTranscript ?? [],
  );
  const [error, setError] = useState<string | null>(null);
  const [language, setLanguage] = useState("hi");
  const analysisTriggeredRef = useRef(false);

  // ── AI clinical analysis stream ─────────────────────────────────────────
  const {
    messages: analysisMessages,
    sendMessage: sendAnalysis,
    status: analysisStatus,
  } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/scribe/analyze",
      body: { appointmentId },
    }),
  });

  // Derive what to display: live session result > persisted from DB
  const assistantAnalysis =
    analysisMessages
      .find((m) => m.role === "assistant")
      ?.parts?.filter(
        (p): p is { type: "text"; text: string } => p.type === "text",
      )
      .map((p) => p.text)
      .join("") ?? null;

  const displayAnalysis = assistantAnalysis ?? existingAnalysis ?? null;

  const handleStart = useCallback(async () => {
    setState("connecting");
    setError(null);

    try {
      const res = await fetch("/api/livekit-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "scribe",
          appointmentId,
          doctorId,
          doctorName,
          patientId,
          language,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Unknown error" }));
        throw new Error(err.error || "Failed to start scribe session");
      }

      const data = await res.json();
      setServerUrl(data.serverUrl);
      setToken(data.participantToken);
      setState("scribing");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect");
      setState("error");
    }
  }, [appointmentId, doctorId, doctorName, patientId, language]);

  const handleStopped = useCallback(
    (transcript: TranscriptEntry[]) => {
      setSavedTranscript(transcript);
      setState("done");
      setToken(null);
      setServerUrl(null);

      // Auto-trigger clinical analysis
      if (!analysisTriggeredRef.current && transcript.length > 0) {
        analysisTriggeredRef.current = true;
        const transcriptText = transcript
          .map((e) => `${e.label || e.speaker}: ${e.text}`)
          .join("\n");
        sendAnalysis({ text: transcriptText });
      }
    },
    [sendAnalysis],
  );

  const handleDisconnect = useCallback(() => {
    if (state === "scribing") {
      // Unexpected disconnect
      setState("error");
      setError(
        "Connection lost. The transcript may have been partially saved.",
      );
    }
  }, [state]);

  return (
    <Card className="border-border/40 shadow-sm bg-white">
      <CardHeader className="pb-2">
        <CardTitle className="font-heading text-sm flex items-center gap-2">
          <Languages className="size-4 text-[--color-primary]" />
          AI Scribe
          <Badge
            variant="outline"
            className="text-[9px] rounded-full ml-1 font-normal"
          >
            Multilingual
          </Badge>
          {state === "scribing" && (
            <Badge className="bg-red-500/10 text-red-600 border-red-200 text-[9px] rounded-full ml-auto animate-pulse">
              <Mic className="size-3 mr-0.5" />
              Live
            </Badge>
          )}
          {state === "done" && savedTranscript.length > 0 && (
            <Badge className="bg-emerald-50 text-emerald-600 border-emerald-200 text-[9px] rounded-full ml-auto">
              <CheckCircle2 className="size-3 mr-0.5" />
              {savedTranscript.length} segments saved
            </Badge>
          )}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Idle state */}
        {state === "idle" && (
          <div className="flex flex-col items-center gap-3 py-6">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-[--color-primary]/10">
              <Mic className="size-6 text-[--color-primary]" />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-[--color-dark]">
                Record consultation with {patientName}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Captures doctor-patient conversation with automatic speaker
                detection.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger className="h-8 text-xs w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hi">Hindi / Hinglish</SelectItem>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="ta">Tamil</SelectItem>
                  <SelectItem value="te">Telugu</SelectItem>
                  <SelectItem value="bn">Bengali</SelectItem>
                  <SelectItem value="gu">Gujarati</SelectItem>
                  <SelectItem value="mr">Marathi</SelectItem>
                  <SelectItem value="kn">Kannada</SelectItem>
                  <SelectItem value="ml">Malayalam</SelectItem>
                  <SelectItem value="pa">Punjabi</SelectItem>
                  <SelectItem value="ur">Urdu</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={handleStart} className="gap-2">
                <Mic className="size-4" />
                Start Scribing
              </Button>
            </div>
          </div>
        )}

        {/* Connecting state */}
        {state === "connecting" && (
          <div className="flex flex-col items-center gap-3 py-8">
            <Loader2 className="size-8 animate-spin text-[--color-primary]" />
            <p className="text-sm text-muted-foreground">
              Setting up live transcription…
            </p>
          </div>
        )}

        {/* Error state */}
        {state === "error" && (
          <div className="flex flex-col items-center gap-3 py-6">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-red-50">
              <AlertCircle className="size-6 text-red-500" />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-red-700">
                {error ?? "Something went wrong"}
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => setState("idle")}
              className="gap-2"
            >
              Try Again
            </Button>
          </div>
        )}

        {/* Active scribing (LiveKit room) */}
        {state === "scribing" && token && serverUrl && (
          <LiveKitRoom
            serverUrl={serverUrl}
            token={token}
            connect={true}
            audio={true}
            video={false}
            onDisconnected={handleDisconnect}
          >
            <ScribeActive
              appointmentId={appointmentId}
              patientName={patientName}
              onStopped={handleStopped}
            />
            <RoomAudioRenderer />
          </LiveKitRoom>
        )}

        {/* Done state — show saved transcript */}
        {state === "done" && savedTranscript.length > 0 && (
          <SavedTranscriptView
            transcript={savedTranscript}
            patientName={patientName}
          />
        )}

        {state === "done" && savedTranscript.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-6">
            <MicOff className="size-8 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              No speech was detected during the session.
            </p>
            <Button
              variant="outline"
              onClick={() => setState("idle")}
              className="gap-2"
            >
              <Mic className="size-4" />
              Try Again
            </Button>
          </div>
        )}

        {/* Clinical analysis — auto-streams after scribing stops */}
        {(displayAnalysis ||
          analysisStatus === "submitted" ||
          analysisStatus === "streaming") && (
          <div className="rounded-xl border border-border/40 bg-white overflow-hidden">
            {/* Header */}
            <div className="flex items-center gap-2 px-3 py-2 border-b border-border/40 bg-violet-50/60">
              <Stethoscope className="size-4 text-violet-600" />
              <p className="text-xs font-semibold text-violet-700 flex-1">
                Clinical Analysis
              </p>
              {(analysisStatus === "submitted" ||
                analysisStatus === "streaming") && (
                <div className="flex items-center gap-1.5 text-[10px] text-violet-500 font-medium">
                  <Loader2 className="size-3 animate-spin" />
                  Analysing…
                </div>
              )}
              {analysisStatus === "ready" && assistantAnalysis && (
                <button
                  onClick={() => {
                    analysisTriggeredRef.current = false;
                    const text = savedTranscript
                      .map((e) => `${e.label || e.speaker}: ${e.text}`)
                      .join("\n");
                    if (text) sendAnalysis({ text });
                  }}
                  className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-violet-600 transition-colors"
                >
                  <RefreshCw className="size-3" />
                  Re-analyse
                </button>
              )}
            </div>

            {/* Streamed markdown content */}
            <div className="px-3 py-2.5 max-h-96 overflow-y-auto">
              {displayAnalysis ? (
                <div className="prose prose-sm prose-slate max-w-none [&_h2]:text-xs [&_h2]:font-semibold [&_h2]:uppercase [&_h2]:tracking-wider [&_h2]:text-violet-700 [&_h2]:mt-3 [&_h2]:mb-1 [&_h2]:first:mt-0 [&_p]:text-xs [&_p]:text-[--color-dark] [&_p]:leading-relaxed [&_li]:text-xs [&_li]:text-[--color-dark] [&_li]:leading-relaxed [&_strong]:font-semibold [&_ul]:my-1 [&_ol]:my-1 [&_ul]:pl-4 [&_ol]:pl-4">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {displayAnalysis}
                  </ReactMarkdown>
                </div>
              ) : (
                <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" />
                  Generating ICD codes, treatments, and medications…
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
