"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Users,
} from "lucide-react";

interface Appointment {
  id: string;
  scheduled_at: string;
  status: string;
  urgency: string;
  chief_complaint: string | null;
  duration_minutes: number;
  patient_id: string;
  patient_name: string;
  patient_avatar: string | null;
}

interface DoctorCalendarViewProps {
  appointments: Appointment[];
  isCalendarConnected: boolean;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatStatus(status: string) {
  return status.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

const urgencyConfig: Record<
  string,
  { label: string; dot: string; bg: string; text: string; border: string }
> = {
  routine: {
    label: "Routine",
    dot: "bg-emerald-500",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-200",
  },
  urgent: {
    label: "Urgent",
    dot: "bg-amber-500",
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200",
  },
  emergency: {
    label: "Emergency",
    dot: "bg-red-500",
    bg: "bg-red-50",
    text: "text-red-700",
    border: "border-red-200",
  },
};

const statusStyles: Record<string, string> = {
  scheduled: "bg-blue-50 text-blue-700 border-blue-200",
  triage_in_progress: "bg-violet-50 text-violet-700 border-violet-200",
  triage_complete: "bg-indigo-50 text-indigo-700 border-indigo-200",
  in_consultation: "bg-sky-50 text-sky-700 border-sky-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-slate-50 text-slate-500 border-slate-200",
};

function isSameDay(d1: Date, d2: Date) {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

function startOfWeek(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function DoctorCalendarView({
  appointments,
  isCalendarConnected,
}: DoctorCalendarViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<"week" | "day">("week");

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const weekStart = useMemo(() => startOfWeek(currentDate), [currentDate]);
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );

  const selectedDay = useMemo(() => {
    const d = new Date(currentDate);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [currentDate]);

  // Filter appointments for the current view
  const visibleAppointments = useMemo(() => {
    if (view === "day") {
      return appointments.filter((a) =>
        isSameDay(new Date(a.scheduled_at), selectedDay),
      );
    }
    // week view
    return appointments.filter((a) => {
      const d = new Date(a.scheduled_at);
      return d >= weekStart && d < addDays(weekStart, 7);
    });
  }, [appointments, view, selectedDay, weekStart]);

  // Group appointments by day for week view
  const appointmentsByDay = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    visibleAppointments.forEach((a) => {
      const key = new Date(a.scheduled_at).toDateString();
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(a);
    });
    // Sort each day's appointments by time
    map.forEach((appts) =>
      appts.sort(
        (a, b) =>
          new Date(a.scheduled_at).getTime() -
          new Date(b.scheduled_at).getTime(),
      ),
    );
    return map;
  }, [visibleAppointments]);

  // Day appointments for day view
  const dayAppointments = useMemo(() => {
    return [...visibleAppointments].sort(
      (a, b) =>
        new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
    );
  }, [visibleAppointments]);

  const navigatePrev = () => {
    if (view === "week") {
      setCurrentDate(addDays(currentDate, -7));
    } else {
      setCurrentDate(addDays(currentDate, -1));
    }
  };

  const navigateNext = () => {
    if (view === "week") {
      setCurrentDate(addDays(currentDate, 7));
    } else {
      setCurrentDate(addDays(currentDate, 1));
    }
  };

  const goToToday = () => setCurrentDate(new Date());

  const headerLabel =
    view === "week"
      ? `${weekDays[0].toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${weekDays[6].toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
      : currentDate.toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        });

  return (
    <div className="space-y-5">
      {/* Connection status banner */}
      {!isCalendarConnected && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 flex items-center gap-3">
          <div className="flex size-8 items-center justify-center rounded-lg bg-amber-100">
            <CalendarIcon className="size-4 text-amber-600" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-amber-800">
              Google Calendar not connected
            </p>
            <p className="text-xs text-amber-600">
              Connect from{" "}
              <Link
                href="/doctor/settings"
                className="underline font-medium hover:text-amber-800"
              >
                Settings
              </Link>{" "}
              to sync availability and auto-create events.
            </p>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={navigatePrev}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl px-4"
            onClick={goToToday}
          >
            Today
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={navigateNext}
          >
            <ChevronRight className="size-4" />
          </Button>
          <h2 className="font-heading font-semibold text-[--color-dark] text-sm sm:text-base ml-2">
            {headerLabel}
          </h2>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-border/50 p-0.5 bg-muted/40">
          <button
            onClick={() => setView("week")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              view === "week"
                ? "bg-white text-[--color-dark] shadow-sm"
                : "text-muted-foreground hover:text-[--color-dark]"
            }`}
          >
            Week
          </button>
          <button
            onClick={() => setView("day")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              view === "day"
                ? "bg-white text-[--color-dark] shadow-sm"
                : "text-muted-foreground hover:text-[--color-dark]"
            }`}
          >
            Day
          </button>
        </div>
      </div>

      {/* Week View */}
      {view === "week" && (
        <div className="grid grid-cols-7 gap-2">
          {weekDays.map((day) => {
            const isToday = isSameDay(day, today);
            const dayAppts = appointmentsByDay.get(day.toDateString()) ?? [];
            return (
              <button
                key={day.toISOString()}
                onClick={() => {
                  setCurrentDate(day);
                  setView("day");
                }}
                className={`flex flex-col rounded-xl border p-2 min-h-30 text-left transition-all hover:shadow-md hover:border-[--color-primary]/30 ${
                  isToday
                    ? "border-[--color-primary]/40 bg-[--color-primary]/5"
                    : "border-border/40 bg-white"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-medium text-muted-foreground uppercase">
                    {day.toLocaleDateString("en-US", { weekday: "short" })}
                  </span>
                  <span
                    className={`text-sm font-bold rounded-full size-7 flex items-center justify-center ${
                      isToday
                        ? "bg-[--color-primary] text-white"
                        : "text-[--color-dark]"
                    }`}
                  >
                    {day.getDate()}
                  </span>
                </div>

                <div className="flex-1 space-y-1">
                  {dayAppts.slice(0, 3).map((a) => {
                    const urg = urgencyConfig[a.urgency ?? "routine"];
                    return (
                      <div
                        key={a.id}
                        className={`rounded-md px-1.5 py-1 text-[10px] leading-tight border ${urg.bg} ${urg.text} ${urg.border}`}
                      >
                        <p className="font-medium truncate">
                          {formatTime(a.scheduled_at)}
                        </p>
                        <p className="truncate opacity-80">{a.patient_name}</p>
                      </div>
                    );
                  })}
                  {dayAppts.length > 3 && (
                    <p className="text-[10px] text-muted-foreground font-medium text-center">
                      +{dayAppts.length - 3} more
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Day View */}
      {view === "day" && (
        <div className="space-y-3">
          {/* Summary */}
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <Users className="size-4" />
            <span>
              {dayAppointments.length} appointment
              {dayAppointments.length !== 1 ? "s" : ""}
            </span>
          </div>

          {dayAppointments.length === 0 ? (
            <Card className="border-dashed border-2 border-border/60 bg-muted/30">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-slate-100 mb-4">
                  <CalendarIcon className="size-7 text-slate-400" />
                </div>
                <h3 className="font-heading font-semibold text-[--color-dark] mb-1">
                  No appointments
                </h3>
                <p className="text-sm text-muted-foreground max-w-sm">
                  No appointments scheduled for this day.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {dayAppointments.map((apt) => {
                const urgency = urgencyConfig[apt.urgency ?? "routine"];
                const stStyle =
                  statusStyles[apt.status] ??
                  "bg-slate-50 text-slate-600 border-slate-200";

                return (
                  <Link
                    key={apt.id}
                    href={`/doctor/patients/${apt.patient_id}`}
                    className="block group"
                  >
                    <Card className="border-border/40 shadow-sm hover:shadow-md transition-all duration-200 bg-white group-hover:border-[--color-primary]/20">
                      <CardContent className="flex items-center gap-4 p-4">
                        {/* Time column */}
                        <div className="shrink-0 text-center min-w-15">
                          <p className="text-sm font-bold text-[--color-dark]">
                            {formatTime(apt.scheduled_at)}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {apt.duration_minutes} min
                          </p>
                        </div>

                        {/* Urgency dot */}
                        <div
                          className={`size-2.5 rounded-full shrink-0 ${urgency.dot} ${
                            apt.urgency === "emergency" ? "animate-pulse" : ""
                          }`}
                        />

                        {/* Patient info */}
                        <Avatar className="size-10 ring-2 ring-border/50 shrink-0">
                          <AvatarFallback className="bg-slate-100 text-slate-600 font-semibold text-xs">
                            {getInitials(apt.patient_name)}
                          </AvatarFallback>
                        </Avatar>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-sm text-[--color-dark] truncate">
                              {apt.patient_name}
                            </p>
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-medium rounded-full px-2 py-0.5 ${urgency.bg} ${urgency.text} ${urgency.border}`}
                            >
                              {urgency.label}
                            </Badge>
                          </div>
                          {apt.chief_complaint && (
                            <p className="text-xs text-muted-foreground mt-0.5 truncate">
                              {apt.chief_complaint}
                            </p>
                          )}
                        </div>

                        <Badge
                          variant="outline"
                          className={`text-[10px] rounded-full px-2 py-0.5 shrink-0 ${stStyle}`}
                        >
                          {formatStatus(apt.status)}
                        </Badge>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
