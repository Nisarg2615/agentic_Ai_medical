import { SignupForm } from "@/components/auth/signup-form";

export const metadata = {
  title: "Create Account — MedPrep AI",
};

export default function SignupPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-[--color-light] via-sky-50/40 to-cyan-50/30 flex items-center justify-center p-4">
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-[--color-primary]/5 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[--color-accent]/8 blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">
        {/* Logo / Brand */}
        <div className="mb-8 text-center">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[--color-primary] shadow-lg shadow-[--color-primary]/30 mb-4">
            <svg
              className="h-7 w-7 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
              />
            </svg>
          </div>
          <h1 className="font-heading text-2xl font-bold text-[--color-dark]">
            Join MedPrep AI
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create your account to get started
          </p>
        </div>

        {/* Card */}
        <div className="rounded-2xl border border-slate-100 bg-white/80 backdrop-blur-sm p-8 shadow-xl shadow-slate-200/60">
          <SignupForm />
        </div>

        {/* Trust indicators */}
        <div className="mt-5 flex items-center justify-center gap-5 text-xs text-slate-400">
          <span className="flex items-center gap-1">
            <svg
              className="h-3.5 w-3.5 text-[--color-accent]"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
            HIPAA compliant
          </span>
          <span className="flex items-center gap-1">
            <svg
              className="h-3.5 w-3.5 text-[--color-accent]"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                clipRule="evenodd"
              />
            </svg>
            End-to-end encrypted
          </span>
        </div>
      </div>
    </main>
  );
}
