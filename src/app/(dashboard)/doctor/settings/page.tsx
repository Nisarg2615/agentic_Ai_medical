import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Settings,
  User,
  CalendarDays,
  CheckCircle2,
  AlertCircle,
  Link2,
} from "lucide-react";

export const metadata = {
  title: "Settings — MedPrep AI",
};

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export default async function DoctorSettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, avatar_url, phone")
    .eq("id", user.id)
    .single();

  const { data: doctorProfile } = await supabase
    .from("doctor_profiles")
    .select(
      "specialty, bio, location, years_experience, google_calendar_id, google_refresh_token, is_accepting_patients",
    )
    .eq("id", user.id)
    .single();

  const isCalendarConnected = !!doctorProfile?.google_refresh_token;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[--color-dark]">
          Settings
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your profile and integrations
        </p>
      </div>

      {/* Profile Card */}
      <Card className="border-border/40 shadow-sm bg-white">
        <CardHeader className="pb-4">
          <CardTitle className="font-heading text-lg flex items-center gap-2">
            <User className="size-5 text-[--color-primary]" />
            Profile
          </CardTitle>
          <CardDescription>Your public profile information</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-5">
            <Avatar className="size-16 ring-2 ring-[--color-primary]/10 shadow-sm">
              <AvatarImage
                src={profile?.avatar_url ?? undefined}
                alt={profile?.full_name ?? ""}
              />
              <AvatarFallback className="bg-gradient-to-br from-[--color-primary]/15 to-[--color-secondary]/10 text-[--color-primary] font-bold text-xl">
                {getInitials(profile?.full_name ?? "Dr")}
              </AvatarFallback>
            </Avatar>

            <div className="flex-1 space-y-2">
              <div>
                <p className="font-heading font-bold text-[--color-dark] text-lg">
                  Dr. {profile?.full_name ?? "Unknown"}
                </p>
                <p className="text-sm text-muted-foreground">{user.email}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Badge
                  variant="secondary"
                  className="rounded-full bg-[--color-primary]/8 text-[--color-primary] border-0 text-xs"
                >
                  {doctorProfile?.specialty ?? "General Practice"}
                </Badge>
                {doctorProfile?.location && (
                  <Badge variant="outline" className="rounded-full text-xs">
                    {doctorProfile.location}
                  </Badge>
                )}
                {doctorProfile?.years_experience && (
                  <Badge variant="outline" className="rounded-full text-xs">
                    {doctorProfile.years_experience} years experience
                  </Badge>
                )}
                <Badge
                  variant="outline"
                  className={`rounded-full text-xs ${
                    doctorProfile?.is_accepting_patients !== false
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-red-50 text-red-600 border-red-200"
                  }`}
                >
                  {doctorProfile?.is_accepting_patients !== false
                    ? "Accepting Patients"
                    : "Not Accepting"}
                </Badge>
              </div>

              {doctorProfile?.bio && (
                <p className="text-sm text-muted-foreground leading-relaxed pt-1">
                  {doctorProfile.bio}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Google Calendar Integration */}
      <Card className="border-border/40 shadow-sm bg-white">
        <CardHeader className="pb-4">
          <CardTitle className="font-heading text-lg flex items-center gap-2">
            <CalendarDays className="size-5 text-[--color-primary]" />
            Google Calendar
          </CardTitle>
          <CardDescription>
            Connect your Google Calendar to manage appointment availability
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {isCalendarConnected ? (
                <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-50">
                  <CheckCircle2 className="size-5 text-emerald-600" />
                </div>
              ) : (
                <div className="flex size-10 items-center justify-center rounded-xl bg-amber-50">
                  <AlertCircle className="size-5 text-amber-600" />
                </div>
              )}
              <div>
                <p className="text-sm font-medium text-[--color-dark]">
                  {isCalendarConnected ? "Connected" : "Not connected"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isCalendarConnected
                    ? `Calendar ID: ${doctorProfile?.google_calendar_id ?? "primary"}`
                    : "Connect to enable appointment scheduling"}
                </p>
              </div>
            </div>

            <Button
              variant={isCalendarConnected ? "outline" : "default"}
              size="sm"
              className="rounded-xl"
              disabled
            >
              <Link2 className="size-4" />
              {isCalendarConnected ? "Reconnect" : "Connect Calendar"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
