"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Role = "patient" | "doctor";

const SPECIALTIES = [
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

export function SignupForm() {
  const router = useRouter();
  const [role, setRole] = useState<Role>("patient");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [specialty, setSpecialty] = useState("General Practice");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleGoogleSignUp() {
    setError(null);
    setGoogleLoading(true);
    const supabase = createClient();

    // Build redirect URL carrying role metadata so the callback can set it
    const params = new URLSearchParams({ role });
    if (role === "doctor") params.set("specialty", specialty);
    const redirectTo = `${window.location.origin}/auth/callback?${params}`;

    // Doctors get Google Calendar scope so we can manage their availability;
    // patients only need identity scopes.
    const doctorScopes = [
      "openid",
      "email",
      "profile",
      "https://www.googleapis.com/auth/calendar",
    ].join(" ");
    const patientScopes = "openid email profile";

    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        scopes: role === "doctor" ? doctorScopes : patientScopes,
        queryParams:
          role === "doctor"
            ? {
                access_type: "offline", // request refresh_token
                prompt: "consent", // force consent so refresh_token is always returned
              }
            : undefined,
      },
    });

    if (oauthError) {
      setError(oauthError.message);
      setGoogleLoading(false);
    }
    // On success the browser is redirected to Google — no further action needed
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          role,
          full_name: fullName,
          ...(role === "doctor" ? { specialty } : {}),
        },
      },
    });

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    // If email confirmation is disabled, redirect directly
    setSuccess(true);
    setTimeout(() => {
      router.push("/login");
    }, 2000);
  }

  if (success) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-6 py-5 text-center">
        <div className="mb-1 text-sm font-semibold text-emerald-700">
          Account created!
        </div>
        <p className="text-sm text-emerald-600">
          Check your email to confirm your account, then sign in.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Role toggle — pick role BEFORE OAuth so we know which scopes to request */}
      <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
        {(["patient", "doctor"] as Role[]).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRole(r)}
            className={`flex-1 rounded-lg py-2 text-sm font-medium capitalize transition-all ${
              role === r
                ? "bg-white text-[--color-primary] shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {r === "doctor" ? "👨‍⚕️ Doctor" : "🧑 Patient"}
          </button>
        ))}
      </div>

      {/* Doctor specialty shown before Google so it can be passed in redirect */}
      {role === "doctor" && (
        <div className="space-y-1.5">
          <label
            htmlFor="specialty"
            className="block text-sm font-medium text-[--color-dark]/70"
          >
            Specialty
          </label>
          <select
            id="specialty"
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[--color-dark] outline-none transition focus:border-[--color-primary] focus:ring-3 focus:ring-[--color-primary]/10"
          >
            {SPECIALTIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Google OAuth — role-specific scopes */}
      <button
        type="button"
        onClick={handleGoogleSignUp}
        disabled={googleLoading || loading}
        className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-medium text-[--color-dark] shadow-sm transition hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.98]"
      >
        {googleLoading ? (
          <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
        ) : (
          <svg className="h-4 w-4" viewBox="0 0 24 24">
            <path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              fill="#4285F4"
            />
            <path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              fill="#FBBC05"
            />
            <path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              fill="#EA4335"
            />
          </svg>
        )}
        {role === "doctor"
          ? "Sign up with Google + Calendar access"
          : "Sign up with Google"}
      </button>

      {role === "doctor" && (
        <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-600">
          Google Calendar access is requested so patients can see your
          availability and book slots.
        </p>
      )}

      {/* Divider */}
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-100" />
        <span className="text-xs text-slate-400">or sign up with email</span>
        <div className="h-px flex-1 bg-slate-100" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-1.5">
          <label
            htmlFor="fullName"
            className="block text-sm font-medium text-[--color-dark]/70"
          >
            Full name
          </label>
          <input
            id="fullName"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Dr. Sarah Johnson"
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[--color-dark] placeholder:text-slate-400 outline-none transition focus:border-[--color-primary] focus:ring-3 focus:ring-[--color-primary]/10"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="signupEmail"
            className="block text-sm font-medium text-[--color-dark]/70"
          >
            Email address
          </label>
          <input
            id="signupEmail"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[--color-dark] placeholder:text-slate-400 outline-none transition focus:border-[--color-primary] focus:ring-3 focus:ring-[--color-primary]/10"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="signupPassword"
            className="block text-sm font-medium text-[--color-dark]/70"
          >
            Password
          </label>
          <input
            id="signupPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[--color-dark] placeholder:text-slate-400 outline-none transition focus:border-[--color-primary] focus:ring-3 focus:ring-[--color-primary]/10"
          />
        </div>

        {role === "doctor" && (
          <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-600">
            Specialty: <strong>{specialty}</strong> — change it above if needed.
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-[--color-primary] px-6 py-3 text-sm font-semibold text-white shadow-md shadow-[--color-primary]/25 transition hover:bg-[--color-secondary] disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.98]"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg
                className="h-4 w-4 animate-spin"
                viewBox="0 0 24 24"
                fill="none"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              Creating account…
            </span>
          ) : (
            `Create ${role} account`
          )}
        </button>

        <p className="text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-[--color-primary] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
