"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BookingChat } from "@/components/appointments/booking-chat";
import { VoiceBookingChat } from "@/components/appointments/voice-booking-chat";
import {
  Search,
  MapPin,
  Filter,
  X,
  Stethoscope,
  GraduationCap,
  Loader2,
  CalendarDays,
  ChevronRight,
  Mic,
  MessageSquare,
} from "lucide-react";

const SPECIALTIES = [
  "All Specialties",
  "General Practice",
  "Cardiology",
  "Dermatology",
  "Emergency Medicine",
  "Endocrinology",
  "Gastroenterology",
  "Neurology",
  "Obstetrics & Gynecology",
  "Oncology",
  "Ophthalmology",
  "Orthopedics",
  "Pediatrics",
  "Psychiatry",
  "Pulmonology",
  "Radiology",
  "Surgery",
  "Urology",
];

interface DoctorProfile {
  specialty: string;
  bio: string | null;
  location: string | null;
  years_experience: number | null;
  is_accepting_patients: boolean | null;
}

interface DoctorResult {
  id: string;
  full_name: string;
  avatar_url: string | null;
  doctor_profiles: DoctorProfile | null;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export default function DoctorSearchPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSpecialty, setSelectedSpecialty] = useState("All Specialties");
  const [doctors, setDoctors] = useState<DoctorResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDoctor, setSelectedDoctor] = useState<DoctorResult | null>(
    null,
  );
  const [chatKey, setChatKey] = useState(0); // re-mounts BookingChat on doctor change
  const [mode, setMode] = useState<"text" | "voice">("voice");
  const [currentPatient, setCurrentPatient] = useState<{
    id: string;
    name: string;
  } | null>(null);

  // Fetch the logged-in patient from Supabase auth
  useEffect(() => {
    async function fetchPatient() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Get the patient's display name from the profiles table
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .single();

      setCurrentPatient({
        id: user.id,
        name: profile?.full_name ?? user.user_metadata?.full_name ?? "Patient",
      });
    }
    fetchPatient();
  }, []);

  const fetchDoctors = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();

    let query = supabase
      .from("profiles")
      .select(
        `id, full_name, avatar_url,
         doctor_profiles(specialty, bio, location, years_experience, is_accepting_patients)`,
      )
      .eq("role", "doctor");

    if (searchQuery.trim()) {
      query = query.ilike("full_name", `%${searchQuery.trim()}%`);
    }

    const { data, error } = await query;

    if (!error && data) {
      let results = data as unknown as DoctorResult[];
      if (selectedSpecialty !== "All Specialties") {
        results = results.filter(
          (d) => d.doctor_profiles?.specialty === selectedSpecialty,
        );
      }
      results = results.filter(
        (d) => d.doctor_profiles?.is_accepting_patients !== false,
      );
      setDoctors(results);
    }

    setLoading(false);
  }, [searchQuery, selectedSpecialty]);

  useEffect(() => {
    const timer = setTimeout(fetchDoctors, 300);
    return () => clearTimeout(timer);
  }, [fetchDoctors]);

  function handleSelectDoctor(doctor: DoctorResult) {
    setSelectedDoctor(doctor);
    setChatKey((k) => k + 1); // reset chat when doctor changes
  }

  return (
    <div
      className={`flex gap-6 h-full transition-all duration-300 ${selectedDoctor ? "max-w-7xl" : "max-w-5xl"}`}
    >
      {/* Left column — doctor list */}
      <div
        className={`flex flex-col gap-6 min-w-0 flex-1 ${selectedDoctor ? "max-w-[52%]" : "w-full"}`}
      >
        {/* Header */}
        <div>
          <h1 className="font-heading text-2xl font-bold text-[--color-dark]">
            Find a Doctor
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Browse our network of specialists and book your appointment
          </p>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Search by doctor name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-11 rounded-xl border-border/60 bg-white shadow-sm focus-visible:ring-[--color-primary]/20 focus-visible:border-[--color-primary]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-[--color-dark] transition-colors"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="relative">
            <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none z-10" />
            <select
              value={selectedSpecialty}
              onChange={(e) => setSelectedSpecialty(e.target.value)}
              className="h-11 rounded-xl border border-border/60 bg-white shadow-sm pl-10 pr-8 text-sm text-[--color-dark] outline-none transition focus:ring-2 focus:ring-[--color-primary]/20 focus:border-[--color-primary] appearance-none cursor-pointer min-w-[180px]"
            >
              {SPECIALTIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active filter chips */}
        {(selectedSpecialty !== "All Specialties" || searchQuery) && (
          <div className="flex flex-wrap gap-2 -mt-2">
            {selectedSpecialty !== "All Specialties" && (
              <Badge
                variant="secondary"
                className="rounded-full bg-[--color-primary]/8 text-[--color-primary] border border-[--color-primary]/15 px-3 py-1 gap-1.5 cursor-pointer hover:bg-[--color-primary]/12 transition-colors"
                onClick={() => setSelectedSpecialty("All Specialties")}
              >
                <Stethoscope className="size-3" />
                {selectedSpecialty}
                <X className="size-3 ml-0.5" />
              </Badge>
            )}
            {searchQuery && (
              <Badge
                variant="secondary"
                className="rounded-full bg-slate-100 text-slate-600 border border-slate-200 px-3 py-1 gap-1.5 cursor-pointer hover:bg-slate-200 transition-colors"
                onClick={() => setSearchQuery("")}
              >
                <Search className="size-3" />
                &quot;{searchQuery}&quot;
                <X className="size-3 ml-0.5" />
              </Badge>
            )}
          </div>
        )}

        {/* Results */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="size-8 text-[--color-primary] animate-spin mb-3" />
            <p className="text-sm text-muted-foreground">Finding doctors...</p>
          </div>
        ) : doctors.length === 0 ? (
          <Card className="border-dashed border-2 border-border/60 bg-muted/30">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-slate-100 mb-4">
                <Search className="size-7 text-slate-400" />
              </div>
              <h3 className="font-heading font-semibold text-[--color-dark] mb-1">
                No doctors found
              </h3>
              <p className="text-sm text-muted-foreground max-w-sm">
                Try adjusting your search or filters.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {doctors.map((doctor) => {
              const dp = doctor.doctor_profiles;
              const isSelected = selectedDoctor?.id === doctor.id;

              return (
                <Card
                  key={doctor.id}
                  className={`border-border/40 shadow-sm transition-all duration-300 bg-white group relative overflow-hidden cursor-pointer
                    ${
                      isSelected
                        ? "border-[--color-primary]/40 shadow-md ring-2 ring-[--color-primary]/15"
                        : "hover:shadow-lg hover:border-[--color-primary]/20"
                    }`}
                  onClick={() => handleSelectDoctor(doctor)}
                >
                  {/* Top color bar */}
                  <div
                    className={`absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-[--color-primary] to-[--color-secondary] transition-opacity duration-300 ${isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
                  />

                  <CardContent className="p-4">
                    <div className="flex gap-3 items-start">
                      <Avatar className="size-12 ring-2 ring-[--color-primary]/10 shrink-0 shadow-sm">
                        <AvatarImage
                          src={doctor.avatar_url ?? undefined}
                          alt={doctor.full_name}
                        />
                        <AvatarFallback className="bg-gradient-to-br from-[--color-primary]/15 to-[--color-secondary]/10 text-[--color-primary] font-bold text-base">
                          {getInitials(doctor.full_name)}
                        </AvatarFallback>
                      </Avatar>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-heading font-bold text-[--color-dark] text-sm">
                              Dr. {doctor.full_name}
                            </h3>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <Badge
                                variant="secondary"
                                className="rounded-full bg-[--color-primary]/8 text-[--color-primary] border-0 text-[10px] font-medium px-2 py-0.5"
                              >
                                <Stethoscope className="size-2.5 mr-1" />
                                {dp?.specialty ?? "General Practice"}
                              </Badge>
                              {dp?.years_experience && (
                                <Badge
                                  variant="outline"
                                  className="rounded-full text-[10px] font-medium px-2 py-0.5 border-border/50"
                                >
                                  <GraduationCap className="size-2.5 mr-1" />
                                  {dp.years_experience}y
                                </Badge>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 mt-0.5">
                            {isSelected ? (
                              <div className="flex size-6 items-center justify-center rounded-full bg-[--color-primary] text-white">
                                <CalendarDays className="size-3" />
                              </div>
                            ) : (
                              <ChevronRight className="size-4 text-muted-foreground/40 group-hover:text-[--color-primary]/60 transition-colors" />
                            )}
                          </div>
                        </div>

                        {dp?.location && (
                          <div className="flex items-center gap-1 mt-1.5 text-[11px] text-muted-foreground">
                            <MapPin className="size-3 shrink-0" />
                            <span className="truncate">{dp.location}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Right column — booking chat */}
      {selectedDoctor && (
        <div
          className="flex flex-col flex-1 min-w-0 sticky top-6 self-start"
          style={{ height: "calc(100vh - 10rem)", minHeight: "520px" }}
        >
          <div className="flex items-center justify-between mb-3 shrink-0">
            <p className="text-sm font-medium text-[--color-dark]">
              Schedule appointment
            </p>
            <div className="flex items-center gap-2">
              <div className="flex items-center bg-muted/60 rounded-lg p-0.5">
                <button
                  onClick={() => {
                    setMode("voice");
                    setChatKey((k) => k + 1);
                  }}
                  className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-all ${
                    mode === "voice"
                      ? "bg-[--color-primary] text-white shadow-sm"
                      : "text-muted-foreground hover:text-[--color-dark]"
                  }`}
                >
                  <Mic className="size-3" />
                  Voice
                </button>
                <button
                  onClick={() => {
                    setMode("text");
                    setChatKey((k) => k + 1);
                  }}
                  className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-all ${
                    mode === "text"
                      ? "bg-[--color-primary] text-white shadow-sm"
                      : "text-muted-foreground hover:text-[--color-dark]"
                  }`}
                >
                  <MessageSquare className="size-3" />
                  Text
                </button>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 rounded-full text-muted-foreground hover:text-[--color-dark]"
                onClick={() => setSelectedDoctor(null)}
              >
                <X className="size-3.5" />
              </Button>
            </div>
          </div>
          <div className="flex-1 min-h-0">
            {mode === "voice" ? (
              <VoiceBookingChat
                key={`voice-${chatKey}`}
                doctorId={selectedDoctor.id}
                doctorName={selectedDoctor.full_name}
                patientId={currentPatient?.id}
                patientName={currentPatient?.name}
              />
            ) : (
              <BookingChat
                key={`text-${chatKey}`}
                doctorId={selectedDoctor.id}
                doctorName={selectedDoctor.full_name}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
