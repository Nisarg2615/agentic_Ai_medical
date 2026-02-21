import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  // Metadata forwarded from signup via redirectTo query params
  const roleParam = searchParams.get("role") as "doctor" | "patient" | null;
  const specialtyParam = searchParams.get("specialty");

  // `next` can override the post-auth destination
  const next = searchParams.get("next") ?? "/";

  if (code) {
    const supabase = await createClient();
    const { data: sessionData, error } =
      await supabase.auth.exchangeCodeForSession(code);

    if (!error && sessionData?.user) {
      const user = sessionData.user;
      const session = sessionData.session;

      // ── Handle OAuth sign-ups / role upgrades ────────────────────────────
      // The DB trigger defaults new Google OAuth users to 'patient'.
      // If a role param was passed (from the signup page), apply it now.
      if (roleParam) {
        // Upsert profile with the chosen role (handles both new and existing)
        await supabase
          .from("profiles")
          .update({
            role: roleParam,
            // Only overwrite full_name if not already set (trigger may have set it)
            full_name:
              user.user_metadata?.full_name ||
              user.user_metadata?.name ||
              user.email ||
              "",
            avatar_url: user.user_metadata?.avatar_url || null,
          })
          .eq("id", user.id);

        if (roleParam === "doctor") {
          // Upsert doctor_profiles — the trigger may not have created it
          // (trigger defaults to patient) so we ensure it exists here
          await supabase.from("doctor_profiles").upsert(
            {
              id: user.id,
              specialty: specialtyParam ?? "General Practice",
              // Store Google refresh token so we can call Calendar API later
              // provider_refresh_token is only available right after exchange
              ...(session.provider_refresh_token
                ? { google_refresh_token: session.provider_refresh_token }
                : {}),
            },
            { onConflict: "id" }
          );

          // Remove any patient_profiles row the trigger may have created
          await supabase.from("patient_profiles").delete().eq("id", user.id);
        } else {
          // Ensure patient_profiles exists
          await supabase
            .from("patient_profiles")
            .upsert({ id: user.id }, { onConflict: "id" });

          // Remove stale doctor_profiles if somehow created
          await supabase.from("doctor_profiles").delete().eq("id", user.id);
        }
      } else if (roleParam === null) {
        // Returning OAuth user (login, not signup) — refresh calendar token if present
        if (session.provider_refresh_token) {
          await supabase
            .from("doctor_profiles")
            .update({ google_refresh_token: session.provider_refresh_token })
            .eq("id", user.id);
        }
      }

      // ── Determine redirect destination ──────────────────────────────────
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      const destination =
        next !== "/"
          ? next
          : profile?.role === "doctor"
            ? "/doctor"
            : "/patient";

      return NextResponse.redirect(`${origin}${destination}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
