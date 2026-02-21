import { Card, CardContent } from "@/components/ui/card";
import { Video } from "lucide-react";

export const metadata = {
  title: "AI Triage — MedPrep AI",
};

export default function TriagePage() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[--color-dark]">
          AI Triage Session
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Voice-powered pre-consultation triage with AI
        </p>
      </div>

      <Card className="border-dashed border-2 border-border/60 bg-muted/30">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-violet-50 mb-4">
            <Video className="size-7 text-violet-600" />
          </div>
          <h3 className="font-heading font-semibold text-[--color-dark] mb-1">
            Triage Room
          </h3>
          <p className="text-sm text-muted-foreground max-w-sm">
            The AI triage room with voice, video, and body map will be available
            once the LiveKit agent is set up in Phase 4.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
