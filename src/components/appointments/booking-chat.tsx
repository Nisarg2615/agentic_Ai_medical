"use client";

import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  PromptInputProvider,
  PromptInputSubmit,
  PromptInputTextarea,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithToolCalls,
} from "ai";
import {
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquare,
  XCircle,
} from "lucide-react";

interface BookingChatProps {
  doctorId: string;
  doctorName: string;
  /** Called when a booking is confirmed */
  onBooked?: (appointmentId: string) => void;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString([], {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export function BookingChat({
  doctorId,
  doctorName,
  onBooked,
}: BookingChatProps) {
  const { messages, sendMessage, status } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/chat/book",
      body: { doctorId, doctorName },
    }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
  });

  function handleSubmit(message: PromptInputMessage) {
    if (!message.text.trim()) return;
    sendMessage({ text: message.text });
  }

  const initialText = `I'd like to book an appointment with Dr. ${doctorName}.`;

  return (
    <PromptInputProvider initialInput={initialText}>
      <div className="flex flex-col h-full bg-white rounded-2xl border border-border/40 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border/40 bg-gradient-to-r from-[--color-primary]/5 to-[--color-secondary]/5 shrink-0">
          <div className="flex size-8 items-center justify-center rounded-xl bg-[--color-primary]/10">
            <MessageSquare className="size-4 text-[--color-primary]" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[--color-dark] leading-tight truncate">
              Book with Dr. {doctorName}
            </p>
            <p className="text-[11px] text-muted-foreground">
              AI booking assistant · multilingual
            </p>
          </div>
          <div className="ml-auto">
            <div className="size-2 rounded-full bg-[--color-accent]" />
          </div>
        </div>

        {/* Messages */}
        <Conversation className="flex-1 min-h-0">
          {messages.length === 0 ? (
            <ConversationEmptyState
              title={`Book with Dr. ${doctorName}`}
              description="Tell me what date works for you and I'll find available slots."
              icon={
                <CalendarDays className="size-10 text-[--color-primary]/30" />
              }
            />
          ) : (
            <ConversationContent className="gap-4 p-4">
              {messages.map((message) => (
                <Message key={message.id} from={message.role}>
                  {message.parts.map((part, i) => {
                    // ── Plain text ──────────────────────────────────────────
                    if (part.type === "text") {
                      return (
                        <MessageContent key={i}>
                          <MessageResponse>{part.text}</MessageResponse>
                        </MessageContent>
                      );
                    }

                    // ── checkAvailability tool ───────────────────────────────
                    if (part.type === "tool-checkAvailability") {
                      if (
                        part.state === "input-streaming" ||
                        part.state === "input-available"
                      ) {
                        return (
                          <div
                            key={i}
                            className="flex items-center gap-2 text-xs text-muted-foreground py-1"
                          >
                            <Loader2 className="size-3.5 animate-spin text-[--color-primary]" />
                            <span>Checking available slots…</span>
                          </div>
                        );
                      }

                      if (part.state === "output-available") {
                        const { slots } = part.output as {
                          slots: Array<{ start: string; end: string }>;
                          success: boolean;
                          message: string;
                        };

                        if (!slots?.length) {
                          return (
                            <div
                              key={i}
                              className="flex items-center gap-2 text-xs text-muted-foreground py-1"
                            >
                              <CalendarDays className="size-3.5" />
                              <span>No slots found for that date.</span>
                            </div>
                          );
                        }

                        return (
                          <div key={i} className="space-y-1.5 py-1">
                            <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                              <Clock className="size-3.5 text-[--color-primary]" />
                              {slots.length} available slot
                              {slots.length !== 1 ? "s" : ""} on{" "}
                              {formatDate(slots[0].start)}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {slots.map((slot, si) => (
                                <Badge
                                  key={si}
                                  variant="secondary"
                                  className="rounded-full text-[11px] px-2.5 py-1 bg-[--color-primary]/8 text-[--color-primary] border border-[--color-primary]/15 font-medium"
                                >
                                  {formatTime(slot.start)} –{" "}
                                  {formatTime(slot.end)}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        );
                      }

                      if (part.state === "output-error") {
                        return (
                          <div
                            key={i}
                            className="flex items-center gap-2 text-xs text-destructive py-1"
                          >
                            <XCircle className="size-3.5" />
                            <span>
                              Failed to fetch slots. Please try again.
                            </span>
                          </div>
                        );
                      }
                    }

                    // ── bookAppointment tool ─────────────────────────────────
                    if (part.type === "tool-bookAppointment") {
                      if (
                        part.state === "input-streaming" ||
                        part.state === "input-available"
                      ) {
                        return (
                          <div
                            key={i}
                            className="flex items-center gap-2 text-xs text-muted-foreground py-1"
                          >
                            <Loader2 className="size-3.5 animate-spin text-[--color-primary]" />
                            <span>Booking your appointment…</span>
                          </div>
                        );
                      }

                      if (part.state === "output-available") {
                        const result = part.output as {
                          success: boolean;
                          appointmentId: string | null;
                          scheduledAt: string | null;
                          message: string;
                        };

                        if (result.success && result.scheduledAt) {
                          onBooked?.(result.appointmentId ?? "");
                          return (
                            <div
                              key={i}
                              className="flex items-start gap-3 rounded-xl border border-[--color-accent]/30 bg-[--color-accent]/8 p-3"
                            >
                              <CheckCircle2 className="size-5 text-[--color-accent] shrink-0 mt-0.5" />
                              <div>
                                <p className="text-sm font-semibold text-[--color-dark]">
                                  Appointment Confirmed
                                </p>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {formatDate(result.scheduledAt)} at{" "}
                                  {formatTime(result.scheduledAt)} with Dr.{" "}
                                  {doctorName}
                                </p>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={i}
                            className="flex items-center gap-2 text-xs text-destructive py-1"
                          >
                            <XCircle className="size-3.5" />
                            <span>{result.message}</span>
                          </div>
                        );
                      }
                    }

                    return null;
                  })}
                </Message>
              ))}
              {(status === "streaming" || status === "submitted") && (
                <Message from="assistant">
                  <MessageContent>
                    <Shimmer duration={1.5} className="text-sm">
                      Finding the best time for you...
                    </Shimmer>
                  </MessageContent>
                </Message>
              )}
            </ConversationContent>
          )}
          <ConversationScrollButton />
        </Conversation>

        {/* Input */}
        <div className="shrink-0 border-t border-border/40 p-3">
          <PromptInput
            onSubmit={handleSubmit}
            className="rounded-xl border-border/50 shadow-sm focus-within:border-[--color-primary]/40 focus-within:ring-2 focus-within:ring-[--color-primary]/10 transition-all"
          >
            <PromptInputBody>
              <PromptInputTextarea
                placeholder="Type a message… (any language)"
                className="max-h-28 min-h-10 overflow-y-auto text-sm"
              />
            </PromptInputBody>
            <PromptInputFooter className="pt-1">
              <span className="text-[10px] text-muted-foreground/60 ml-1 flex items-center gap-1">
                <CalendarCheck2 className="size-3" />
                Powered by MedPrep AI
              </span>
              <PromptInputSubmit
                status={status}
                className="rounded-lg bg-[--color-primary] hover:bg-[--color-primary]/90 shadow-sm"
              />
            </PromptInputFooter>
          </PromptInput>
        </div>
      </div>
    </PromptInputProvider>
  );
}
