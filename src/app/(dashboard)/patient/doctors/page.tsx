"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Search,
  MapPin,
  Briefcase,
  Star,
  CalendarDays,
  Filter,
  X,
  Stethoscope,
  GraduationCap,
  Loader2,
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

  const fetchDoctors = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();

    let query = supabase
      .from("profiles")
      .select(
        `
        id,
        full_name,
        avatar_url,
        doctor_profiles(
          specialty,
          bio,
          location,
          years_experience,
          is_accepting_patients
        )
      `,
      )
      .eq("role", "doctor");

    if (searchQuery.trim()) {
      query = query.ilike("full_name", `%${searchQuery.trim()}%`);
    }

    const { data, error } = await query;

    if (!error && data) {
      let results = data as unknown as DoctorResult[];

      // Filter by specialty client-side (since join filtering is tricky)
      if (selectedSpecialty !== "All Specialties") {
        results = results.filter(
          (d) => d.doctor_profiles?.specialty === selectedSpecialty,
        );
      }

      // Filter only accepting patients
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

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div>
        <h1 className="font-heading text-2xl font-bold text-[--color-dark]">
          Find a Doctor
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Browse our network of specialists and book your appointment
        </p>
      </div>

      {/* Search & Filter Bar */}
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
            className="h-11 rounded-xl border border-border/60 bg-white shadow-sm pl-10 pr-8 text-sm text-[--color-dark] outline-none transition focus:ring-2 focus:ring-[--color-primary]/20 focus:border-[--color-primary] appearance-none cursor-pointer min-w-[200px]"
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
        <div className="flex flex-wrap gap-2">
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
              Try adjusting your search or filters to find a doctor.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {doctors.map((doctor) => {
            const dp = doctor.doctor_profiles;

            return (
              <Card
                key={doctor.id}
                className="border-border/40 shadow-sm hover:shadow-lg hover:border-[--color-primary]/20 transition-all duration-300 bg-white group relative overflow-hidden"
              >
                {/* Top color bar */}
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[--color-primary] to-[--color-secondary] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                <CardContent className="p-5">
                  <div className="flex gap-4">
                    <Avatar className="size-14 ring-2 ring-[--color-primary]/10 shrink-0 shadow-sm">
                      <AvatarImage
                        src={doctor.avatar_url ?? undefined}
                        alt={doctor.full_name}
                      />
                      <AvatarFallback className="bg-gradient-to-br from-[--color-primary]/15 to-[--color-secondary]/10 text-[--color-primary] font-bold text-lg">
                        {getInitials(doctor.full_name)}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 min-w-0">
                      <h3 className="font-heading font-bold text-[--color-dark] text-base truncate">
                        Dr. {doctor.full_name}
                      </h3>

                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        <Badge
                          variant="secondary"
                          className="rounded-full bg-[--color-primary]/8 text-[--color-primary] border-0 text-[11px] font-medium px-2 py-0.5"
                        >
                          <Stethoscope className="size-3 mr-1" />
                          {dp?.specialty ?? "General Practice"}
                        </Badge>

                        {dp?.years_experience && (
                          <Badge
                            variant="outline"
                            className="rounded-full text-[11px] font-medium px-2 py-0.5 border-border/50"
                          >
                            <GraduationCap className="size-3 mr-1" />
                            {dp.years_experience}y exp
                          </Badge>
                        )}
                      </div>

                      {dp?.location && (
                        <div className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground">
                          <MapPin className="size-3 shrink-0" />
                          <span className="truncate">{dp.location}</span>
                        </div>
                      )}

                      {dp?.bio && (
                        <p className="text-xs text-muted-foreground mt-2 line-clamp-2 leading-relaxed">
                          {dp.bio}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2 mt-4 pt-4 border-t border-border/40">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 rounded-xl border-border/60 text-muted-foreground hover:text-[--color-dark] hover:bg-muted/50 text-xs"
                      onClick={() => setSelectedDoctor(doctor)}
                    >
                      View Profile
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1 rounded-xl bg-[--color-primary] hover:bg-[--color-primary]/90 shadow-md shadow-[--color-primary]/15 text-xs"
                      onClick={() => setSelectedDoctor(doctor)}
                    >
                      <CalendarDays className="size-3.5" />
                      Book Appointment
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Doctor detail/booking dialog — placeholder for Phase 3 slot picker */}
      <Dialog
        open={!!selectedDoctor}
        onOpenChange={(open) => !open && setSelectedDoctor(null)}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          {selectedDoctor && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-4 mb-2">
                  <Avatar className="size-16 ring-2 ring-[--color-primary]/10 shadow-sm">
                    <AvatarImage
                      src={selectedDoctor.avatar_url ?? undefined}
                      alt={selectedDoctor.full_name}
                    />
                    <AvatarFallback className="bg-gradient-to-br from-[--color-primary]/15 to-[--color-secondary]/10 text-[--color-primary] font-bold text-xl">
                      {getInitials(selectedDoctor.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <DialogTitle className="font-heading text-lg">
                      Dr. {selectedDoctor.full_name}
                    </DialogTitle>
                    <DialogDescription className="mt-0.5">
                      {selectedDoctor.doctor_profiles?.specialty ??
                        "General Practice"}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-4">
                {selectedDoctor.doctor_profiles?.bio && (
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {selectedDoctor.doctor_profiles.bio}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-3">
                  {selectedDoctor.doctor_profiles?.location && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <MapPin className="size-4 text-[--color-primary]" />
                      {selectedDoctor.doctor_profiles.location}
                    </div>
                  )}
                  {selectedDoctor.doctor_profiles?.years_experience && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Briefcase className="size-4 text-[--color-primary]" />
                      {selectedDoctor.doctor_profiles.years_experience} years
                    </div>
                  )}
                </div>

                {/* Slot picker will go here in Phase 3 */}
                <div className="rounded-xl border-2 border-dashed border-border/60 bg-muted/30 p-6 text-center">
                  <CalendarDays className="size-8 text-muted-foreground/50 mx-auto mb-2" />
                  <p className="text-sm font-medium text-muted-foreground">
                    Appointment booking coming soon
                  </p>
                  <p className="text-xs text-muted-foreground/70 mt-1">
                    Calendar integration will be available in the next phase
                  </p>
                </div>

                <Button
                  className="w-full rounded-xl shadow-md shadow-[--color-primary]/15"
                  disabled
                >
                  <CalendarDays className="size-4" />
                  Book Appointment
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
