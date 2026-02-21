import { Card, CardContent } from "@/components/ui/card";
import { CalendarDays } from "lucide-react";

export const metadata = {
  title: "Calendar — MedPrep AI",
};

export default function DoctorCalendarPage() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[--color-dark]">
          Calendar
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your availability and view scheduled appointments
        </p>
      </div>

      <Card className="border-dashed border-2 border-border/60 bg-muted/30">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-[--color-primary]/8 mb-4">
            <CalendarDays className="size-7 text-[--color-primary]" />
          </div>
          <h3 className="font-heading font-semibold text-[--color-dark] mb-1">
            Calendar Integration
          </h3>
          <p className="text-sm text-muted-foreground max-w-sm">
            Google Calendar integration will be set up in Phase 3. Connect your
            calendar from Settings to get started.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
