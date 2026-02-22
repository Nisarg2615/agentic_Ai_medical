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
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { FileText, Sparkles } from "lucide-react";

interface DocumentChatProps {
  appointmentId: string;
  patientName: string;
  hasDocuments: boolean;
}

export function DocumentChat({
  appointmentId,
  patientName,
  hasDocuments,
}: DocumentChatProps) {
  const { messages, sendMessage, status } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/chat/documents",
      body: { appointmentId, patientName },
    }),
  });

  function handleSubmit(message: PromptInputMessage) {
    if (!message.text.trim()) return;
    sendMessage({ text: message.text });
  }

  const emptyDescription = hasDocuments
    ? `Ask questions about ${patientName}'s uploaded documents, medical records, and triage results.`
    : `No documents uploaded yet. You can still ask about triage data and appointment details for ${patientName}.`;

  // Extract the last user query for the shimmer message
  const lastUserMessage = [...messages]
    .reverse()
    .find((m) => m.role === "user");
  const lastQuery =
    lastUserMessage?.parts
      ?.filter((p): p is { type: "text"; text: string } => p.type === "text")
      .map((p) => p.text)
      .join(" ") ?? "";

  // Determine shimmer message based on status
  const getShimmerMessage = () => {
    if (status === "submitted" && lastQuery) {
      // Extract key terms (simple heuristic: words 3+ chars)
      const keyTerms = lastQuery
        .split(/\s+/)
        .filter((word) => word.length >= 3)
        .slice(0, 3)
        .join(" ");
      return `Searching documents for "${keyTerms}"...`;
    }
    return "Analyzing patient records...";
  };

  return (
    <PromptInputProvider>
      <div className="flex flex-col h-full bg-white rounded-2xl border border-border/40 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border/40 bg-linear-to-r from-[--color-secondary]/10 to-[--color-accent]/5 shrink-0">
          <div className="flex size-8 items-center justify-center rounded-xl bg-[--color-secondary]/15">
            <Sparkles className="size-4 text-[--color-secondary]" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[--color-dark] leading-tight truncate">
              Patient Records AI
            </p>
            <p className="text-[11px] text-muted-foreground">
              Ask about {patientName}&apos;s documents &amp; triage
            </p>
          </div>
          <div className="shrink-0">
            <div className="size-2 rounded-full bg-[--color-accent]" />
          </div>
        </div>

        {/* Messages */}
        <Conversation className="flex-1 min-h-0">
          {messages.length === 0 ? (
            <ConversationEmptyState
              title="Patient Records Chat"
              description={emptyDescription}
              icon={
                <FileText className="size-10 text-[--color-secondary]/30" />
              }
            />
          ) : (
            <ConversationContent className="gap-4 p-4">
              {messages.map((message) => (
                <Message key={message.id} from={message.role}>
                  {message.parts.map((part, i) => {
                    if (part.type === "text") {
                      return (
                        <MessageContent key={i}>
                          <MessageResponse>{part.text}</MessageResponse>
                        </MessageContent>
                      );
                    }
                    return null;
                  })}
                </Message>
              ))}
              {(status === "streaming" || status === "submitted") && (
                <Message from="assistant">
                  <MessageContent>
                    <Shimmer duration={1.5} className="text-sm">
                      {getShimmerMessage()}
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
            className="rounded-xl border-border/50 shadow-sm focus-within:border-[--color-secondary] focus-within:ring-2 focus-within:ring-[--color-secondary]/10 transition-all"
          >
            <PromptInputBody>
              <PromptInputTextarea
                placeholder="Ask about the patient's records…"
                className="max-h-28 min-h-10 overflow-y-auto text-sm"
              />
            </PromptInputBody>
            <PromptInputFooter className="pt-1">
              <span className="text-[10px] text-muted-foreground/60 ml-1 flex items-center gap-1">
                <Sparkles className="size-3" />
                RAG-powered · MedPrep AI
              </span>
              <PromptInputSubmit
                status={status}
                className="rounded-lg bg-white hover:bg-[--color-secondary]/90 shadow-sm"
              />
            </PromptInputFooter>
          </PromptInput>
        </div>
      </div>
    </PromptInputProvider>
  );
}
