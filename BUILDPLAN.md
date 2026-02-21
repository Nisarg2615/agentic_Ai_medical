# MedPrep AI — Tier 1 Build Plan

> **An AI-iteratable, phase-wise prompt document.**
> Each phase is a self-contained step. Work through them sequentially. Mark each phase DONE before starting the next.

---

## Product Summary

**MedPrep AI** — A voice-first AI pre-consultation, appointment booking, and recovery tracking PWA. Patients get a structured AI triage interview (voice + video) before their doctor visit. The doctor sees a pre-filled clinical summary when they open their dashboard.

---

## Color Palette

| Token               | Hex       | Usage                                 |
| ------------------- | --------- | ------------------------------------- |
| `--color-primary`   | `#1189c9` | Primary buttons, active states, links |
| `--color-secondary` | `#32b3db` | Secondary accents, hover states, tags |
| `--color-accent`    | `#3ce1d3` | Highlights, success states, badges    |
| `--color-dark`      | `#333333` | Text, headings, dark surfaces         |
| `--color-light`     | `#fbfcfe` | Backgrounds, cards, light surfaces    |

Use CSS variables everywhere. Dark text on light backgrounds. Primary blue as the dominant brand color.

---

## Design Directive

> **IMPORTANT: Use the `frontend-design` skill** (`.agents/skills/frontend-design/SKILL.md`) when building ANY frontend component or page.
>
> Aesthetic direction: **Clean Medical-Tech** — crisp white backgrounds with blue accent gradients, generous whitespace, rounded cards with subtle shadows. Think modern health-tech dashboard, NOT generic Bootstrap. Use distinctive typography (e.g., Plus Jakarta Sans for headings, DM Sans for body). No generic Inter/Roboto/Arial.

---

## Skills Reference

| Skill                                | Path                                                       | When to use                              |
| ------------------------------------ | ---------------------------------------------------------- | ---------------------------------------- |
| **frontend-design**                  | `.agents/skills/frontend-design/SKILL.md`                  | Every UI component/page                  |
| **livekit-agents**                   | `.agents/skills/livekit-agents/SKILL.md`                   | All LiveKit agent work                   |
| **nextjs-supabase-auth**             | `.agents/skills/nextjs-supabase-auth/SKILL.md`             | Auth setup, middleware, session handling |
| **supabase-postgres-best-practices** | `.agents/skills/supabase-postgres-best-practices/SKILL.md` | Schema design, queries, RLS policies     |

Read the **full skill file** before starting the related phase. Do not skip.

---

## Tech Stack

| Layer                 | Technology                                       |
| --------------------- | ------------------------------------------------ |
| **Frontend**          | Next.js 15 (App Router), React 19, TypeScript    |
| **Styling**           | Tailwind CSS v4, CSS variables for design tokens |
| **Auth**              | Supabase Auth (`@supabase/ssr`)                  |
| **Database**          | Supabase Postgres (with RLS)                     |
| **Voice/Video Agent** | Python LiveKit Agents SDK (STT-LLM-TTS pipeline) |
| **Frontend LiveKit**  | `@livekit/components-react`, `livekit-client`    |
| **Body Map**          | `react-body-highlighter`                         |
| **Calendar**          | Google Calendar API (freebusy endpoint)          |
| **Deployment**        | Vercel (Next.js), Railway/Fly.io (Python agent)  |
| **Package Manager**   | pnpm (frontend), uv (Python agent)               |

---

## Supabase Project

- **URL:** `https://hjnyquuifwibjosjfrjv.supabase.co`
- **Anon Key:** `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhqbnlxdXVpZndpYmpvc2pmcmp2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE2NDYwODEsImV4cCI6MjA4NzIyMjA4MX0.mIfl7qsUFu58c9viUsgQbBhiQfz9wSDSY_S_rdwBnbs`
- **State:** Empty (no tables, no migrations)

Use `mcp_supabase_apply_migration` for ALL schema changes. Use `mcp_supabase_execute_sql` for seeding and quick queries.

---

## File Structure

```
cavista-hacks/
├── BUILDPLAN.md                    # This document
├── start.md                        # Original brief
│
├── src/                            # All source under src/ (scaffold default)
│   └── app/                        # Next.js App Router
│       ├── layout.tsx              # Root layout (fonts, providers, metadata)
│   ├── page.tsx                    # Landing page / marketing
│   ├── globals.css                 # Tailwind + CSS variables (color palette)
│   │
│   ├── (auth)/                     # Auth group (no layout nesting)
│   │   ├── login/
│   │   │   └── page.tsx            # Unified login (doctor/patient toggle)
│   │   └── signup/
│   │       └── page.tsx            # Unified signup (role selection)
│   │
│   ├── auth/
│   │   └── callback/
│   │       └── route.ts            # OAuth callback handler (must be at /auth/callback to match Supabase redirect URI)
│   │
│   ├── (dashboard)/                # Protected routes group
│   │   ├── layout.tsx              # Dashboard shell (sidebar, topbar)
│   │   │
│   │   ├── patient/                # Patient-side pages
│   │   │   ├── page.tsx            # Patient home (upcoming appts, quick actions)
│   │   │   ├── doctors/
│   │   │   │   └── page.tsx        # Search/browse doctors
│   │   │   ├── triage/
│   │   │   │   └── [appointmentId]/
│   │   │   │       └── page.tsx    # AI triage call room (LiveKit + body map)
│   │   │   └── appointments/
│   │   │       └── page.tsx        # Appointment history
│   │   │
│   │   └── doctor/                 # Doctor-side pages
│   │       ├── page.tsx            # Doctor home (today's queue, urgency cards)
│   │       ├── patients/
│   │       │   └── [patientId]/
│   │       │       └── page.tsx    # Patient detail + clinical summary
│   │       ├── calendar/
│   │       │   └── page.tsx        # Calendar / availability settings
│   │       └── settings/
│   │           └── page.tsx        # Profile, Google Calendar connect
│   │
│   └── api/                        # API Routes
│       ├── livekit-token/
│       │   └── route.ts            # Issue LiveKit room tokens
│       ├── calendar/
│       │   ├── freebusy/
│       │   │   └── route.ts        # Proxy to Google Calendar freebusy
│       │   └── book/
│       │       └── route.ts        # Book appointment on Google Calendar
│       └── webhooks/
│           └── livekit/
│               └── route.ts        # LiveKit webhook (triage completed, etc.)
│
├── components/                     # Shared React components
│   ├── ui/                         # Design system primitives
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   ├── input.tsx
│   │   ├── badge.tsx
│   │   ├── avatar.tsx
│   │   └── dialog.tsx
│   ├── layout/
│   │   ├── sidebar.tsx
│   │   ├── topbar.tsx
│   │   └── mobile-nav.tsx
│   ├── auth/
│   │   ├── login-form.tsx
│   │   └── signup-form.tsx
│   ├── triage/
│   │   ├── triage-room.tsx         # LiveKit room wrapper for triage
│   │   ├── body-map.tsx            # react-body-highlighter wrapper
│   │   ├── transcript-panel.tsx    # Live transcript display
│   │   └── agent-status.tsx        # Agent connection/speaking status
│   ├── appointments/
│   │   ├── appointment-card.tsx
│   │   └── slot-picker.tsx
│   └── doctor/
│       ├── patient-queue.tsx       # Urgency-sorted patient list
│       ├── clinical-summary.tsx    # AI-generated summary card
│       └── urgency-badge.tsx       # 🟢🟡🔴 triage badge
│
├── lib/                            # Utility modules
│   ├── supabase/
│   │   ├── client.ts               # Browser Supabase client
│   │   ├── server.ts               # Server-side Supabase client
│   │   └── middleware.ts            # Auth middleware helper
│   ├── livekit/
│   │   └── token.ts                # Token generation utility
│   ├── google/
│   │   └── calendar.ts             # Google Calendar API helpers
│   └── utils.ts                    # General helpers (cn, formatDate, etc.)
│
├── hooks/                          # Custom React hooks
│   ├── use-user.ts                 # Current user + role hook
│   └── use-appointments.ts         # Fetch appointments hook
│
├── types/                          # TypeScript types
│   ├── database.ts                 # Generated Supabase types (via mcp_supabase_generate_typescript_types)
│   └── index.ts                    # Shared app types
│
├── middleware.ts                   # Next.js middleware (Supabase auth refresh + route protection)
│
├── agent/                          # Python LiveKit Agent (separate deployable)
│   ├── pyproject.toml              # Python project config (uv)
│   ├── .env.local                  # LiveKit + OpenAI + Supabase creds
│   ├── agent.py                    # Main agent entrypoint
│   ├── agents/
│   │   ├── triage_agent.py         # Pre-consult triage agent (voice + vision)
│   │   ├── booking_agent.py        # Appointment booking agent
│   │   └── recovery_agent.py       # Post-visit recovery check-in agent
│   ├── tools/
│   │   ├── calendar_tools.py       # check_availability, book_slot
│   │   ├── body_map_tools.py       # mark_pain_location
│   │   ├── summary_tools.py        # generate_clinical_summary
│   │   └── supabase_tools.py       # save_triage_notes, update_appointment
│   └── tests/
│       └── test_triage_agent.py    # Agent behavior tests
│
├── public/
│   ├── manifest.json               # PWA manifest
│   ├── sw.js                       # Service worker (basic offline)
│   └── icons/                      # App icons (192, 512)
│
├── postcss.config.mjs              # Tailwind v4 PostCSS plugin (no tailwind.config.ts)
├── next.config.ts
├── tsconfig.json                   # paths: @/* → ./src/*
├── package.json
└── .env.local                      # All env vars (Supabase, LiveKit, Google)
```

---

## Environment Variables Needed

```env
# .env.local (Next.js)
NEXT_PUBLIC_SUPABASE_URL=https://hjnyquuifwibjosjfrjv.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=           # Get from Supabase dashboard
LIVEKIT_URL=                         # wss://your-project.livekit.cloud
LIVEKIT_API_KEY=                     # From LiveKit Cloud
LIVEKIT_API_SECRET=                  # From LiveKit Cloud
GOOGLE_CLIENT_ID=                    # Google OAuth for Calendar
GOOGLE_CLIENT_SECRET=                # Google OAuth for Calendar

# agent/.env.local (Python Agent)
LIVEKIT_URL=                         # Same as above
LIVEKIT_API_KEY=                     # Same as above
LIVEKIT_API_SECRET=                  # Same as above
OPENAI_API_KEY=                      # For GPT-4o vision
SUPABASE_URL=https://hjnyquuifwibjosjfrjv.supabase.co
SUPABASE_SERVICE_ROLE_KEY=           # Same service role key
```

---

# PHASES

---

## Phase 0 — Project Scaffolding

**Goal:** Set up the Next.js project, install all deps, configure Tailwind with design tokens, create the base layout.

### Steps:

1. **Scaffold the Next.js project** using `pnpm dlx` — do NOT create files manually, let the CLI generate the project:

   ```bash
   pnpm dlx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*" --use-pnpm
   ```

   > This auto-generates `app/`, `public/`, `tailwind.config.ts`, `tsconfig.json`, `next.config.ts`, `package.json`, and the base `layout.tsx` + `page.tsx`. Do not create these by hand.

2. **Install additional dependencies** after scaffolding:

   ```bash
   pnpm add @supabase/supabase-js @supabase/ssr @livekit/components-react livekit-client react-body-highlighter
   pnpm add -D @types/node
   ```

3. **Edit the scaffold's `app/globals.css`** — replace the generated contents with the design token variables:

   ```css
   @import "tailwindcss";

   :root {
     --color-primary: #1189c9;
     --color-secondary: #32b3db;
     --color-accent: #3ce1d3;
     --color-dark: #333333;
     --color-light: #fbfcfe;
   }
   ```

4. **Note: Tailwind v4 has no `tailwind.config.ts`** — colors are registered via the `@theme inline` block inside `globals.css`. This is already handled in step 3 above with the `@theme inline` block. No separate config file needed.

5. **Edit the scaffold's `app/layout.tsx`** to add:
   - Google Fonts: Plus Jakarta Sans (headings) + DM Sans (body) via `next/font/google`
   - PWA meta tags, `theme-color`, `viewport`
   - Updated `metadata` (title: "MedPrep AI", description)

6. **Create `.env.local`** at the project root with placeholder variables (see env vars section above).

7. **Create only the additional folders** the scaffold didn't generate — use `mkdir -p` in one command, do not create individual empty files:

   ```bash
   mkdir -p \
     app/\(auth\)/login \
     app/\(auth\)/signup \
     app/\(auth\)/callback \
     app/\(dashboard\)/patient/doctors \
     app/\(dashboard\)/patient/triage \
     app/\(dashboard\)/patient/appointments \
     app/\(dashboard\)/doctor/patients \
     app/\(dashboard\)/doctor/calendar \
     app/\(dashboard\)/doctor/settings \
     app/api/livekit-token \
     app/api/calendar/freebusy \
     app/api/calendar/book \
     app/api/webhooks/livekit \
     components/ui \
     components/layout \
     components/auth \
     components/triage \
     components/appointments \
     components/doctor \
     lib/supabase \
     lib/livekit \
     lib/google \
     hooks \
     types \
     agent/agents \
     agent/tools \
     agent/tests
   ```

### Deliverable:

`pnpm dev` runs without errors. All route folders exist. Tailwind compiles with custom colors.

---

## Phase 1 — Database Schema + Auth

**Goal:** Set up Supabase tables, RLS policies, and Supabase Auth with role-based access (doctor / patient).

> **READ FIRST:** `.agents/skills/nextjs-supabase-auth/SKILL.md` and `.agents/skills/supabase-postgres-best-practices/SKILL.md`

### Database Schema

Apply these via `mcp_supabase_apply_migration`:

**Migration 1: `create_profiles`**

```sql
-- Profiles table (extends Supabase auth.users)
CREATE TYPE user_role AS ENUM ('doctor', 'patient');

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  phone TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Doctor-specific profile extension
CREATE TABLE doctor_profiles (
  id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  specialty TEXT NOT NULL,
  bio TEXT,
  location TEXT,
  google_calendar_id TEXT,           -- Their primary Google Calendar ID
  google_refresh_token TEXT,         -- Google OAuth refresh token (captured at signup)
  years_experience INTEGER,
  is_accepting_patients BOOLEAN DEFAULT true
  -- NOTE: No consultation_duration_minutes — use duration_minutes from appointments (default 30)
);

-- Patient-specific profile extension
CREATE TABLE patient_profiles (
  id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  date_of_birth DATE,
  blood_type TEXT,
  allergies TEXT[],
  medications TEXT[],                -- Current medications
  medical_history TEXT,
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT
);

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_profiles ENABLE ROW LEVEL SECURITY;

-- RLS: Users can read their own profile, doctors are publicly listable
CREATE POLICY "Users can view own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Anyone can view doctor profiles" ON profiles
  FOR SELECT USING (role = 'doctor');

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Doctor profiles: public read, self write
CREATE POLICY "Anyone can view doctor profiles" ON doctor_profiles
  FOR SELECT USING (true);

CREATE POLICY "Doctors can update own profile" ON doctor_profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Doctors can insert own profile" ON doctor_profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Patient profiles: self only
CREATE POLICY "Patients can view own profile" ON patient_profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Patients can update own profile" ON patient_profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Patients can insert own profile" ON patient_profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Doctors can view patient profiles for their appointments
CREATE POLICY "Doctors can view their patients" ON patient_profiles
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM appointments
      WHERE appointments.doctor_id = auth.uid()
      AND appointments.patient_id = patient_profiles.id
    )
  );
```

**Migration 2: `create_appointments`**

```sql
CREATE TYPE appointment_status AS ENUM ('scheduled', 'triage_in_progress', 'triage_complete', 'in_consultation', 'completed', 'cancelled');
CREATE TYPE urgency_level AS ENUM ('routine', 'urgent', 'emergency');

CREATE TABLE appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES profiles(id),
  doctor_id UUID NOT NULL REFERENCES profiles(id),
  status appointment_status DEFAULT 'scheduled',
  urgency urgency_level DEFAULT 'routine',
  scheduled_at TIMESTAMPTZ NOT NULL,
  duration_minutes INT DEFAULT 30,
  google_event_id TEXT,               -- Google Calendar event ID
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_appointments_patient ON appointments(patient_id);
CREATE INDEX idx_appointments_doctor ON appointments(doctor_id);
CREATE INDEX idx_appointments_scheduled ON appointments(scheduled_at);
CREATE INDEX idx_appointments_doctor_date ON appointments(doctor_id, scheduled_at);

ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;

-- Patients see their own appointments
CREATE POLICY "Patients view own appointments" ON appointments
  FOR SELECT USING (auth.uid() = patient_id);

-- Doctors see their own appointments
CREATE POLICY "Doctors view own appointments" ON appointments
  FOR SELECT USING (auth.uid() = doctor_id);

-- Patients can create appointments
CREATE POLICY "Patients create appointments" ON appointments
  FOR INSERT WITH CHECK (auth.uid() = patient_id);

-- Both can update their appointments
CREATE POLICY "Participants update appointments" ON appointments
  FOR UPDATE USING (auth.uid() = patient_id OR auth.uid() = doctor_id);
```

**Migration 3: `create_triage_records`**

```sql
CREATE TABLE triage_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES profiles(id),
  doctor_id UUID NOT NULL REFERENCES profiles(id),

  -- Structured triage data
  chief_complaint TEXT,
  symptoms JSONB DEFAULT '[]',           -- [{name, severity, duration, notes}]
  pain_locations JSONB DEFAULT '[]',     -- [{region, intensity, description}] from body map
  pain_scale INTEGER,                    -- 1-10 overall pain scale
  duration_of_symptoms TEXT,
  medications_taken TEXT[],
  allergies_reported TEXT[],
  vital_signs JSONB DEFAULT '{}',        -- {bp, heart_rate, temp, etc.} if captured
  follow_up_questions JSONB DEFAULT '[]',

  -- AI outputs
  ai_summary TEXT,                       -- SOAP-style note generated by agent
  urgency_assessment urgency_level DEFAULT 'routine',
  transcript TEXT,                       -- Full conversation transcript
  recording_url TEXT,                    -- Single recording/snapshot URL

  -- LiveKit metadata
  livekit_room_name TEXT,

  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_triage_appointment ON triage_records(appointment_id);
CREATE INDEX idx_triage_doctor ON triage_records(doctor_id);

ALTER TABLE triage_records ENABLE ROW LEVEL SECURITY;

-- Patients see own triage records
CREATE POLICY "Patients view own triage" ON triage_records
  FOR SELECT USING (auth.uid() = patient_id);

-- Doctors see triage for their patients
CREATE POLICY "Doctors view their triage records" ON triage_records
  FOR SELECT USING (auth.uid() = doctor_id);

-- Service role inserts (from Python agent via service key)
CREATE POLICY "Service can insert triage" ON triage_records
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Service can update triage" ON triage_records
  FOR UPDATE USING (true);
```

### Auth Setup

1. **Create Supabase client utilities** in `lib/supabase/`:
   - `client.ts` — browser client using `createBrowserClient` from `@supabase/ssr`
   - `server.ts` — server client using `createServerClient` from `@supabase/ssr` (reads cookies)
   - `middleware.ts` — helper for refreshing session in middleware

2. **Create `middleware.ts`** at project root:
   - Refresh Supabase auth token on every request
   - Redirect unauthenticated users to `/login`
   - Redirect authenticated users away from `/login` to their role-specific dashboard
   - Route doctors to `/doctor`, patients to `/patient`

3. **Create auth pages:**
   - `/login` — email + password login with doctor/patient toggle
   - `/signup` — registration with role selection (doctor/patient), collected fields change by role
   - `/callback` — OAuth callback route for Google OAuth (needed for doctor calendar)

4. **Create a database trigger** to auto-create a `profiles` row on new user signup:

   ```sql
   CREATE OR REPLACE FUNCTION handle_new_user()
   RETURNS TRIGGER AS $$
   BEGIN
     INSERT INTO profiles (id, role, full_name)
     VALUES (
       NEW.id,
       COALESCE(NEW.raw_user_meta_data->>'role', 'patient')::user_role,
       COALESCE(NEW.raw_user_meta_data->>'full_name', 'User')
     );
     RETURN NEW;
   END;
   $$ LANGUAGE plpgsql SECURITY DEFINER;

   CREATE TRIGGER on_auth_user_created
     AFTER INSERT ON auth.users
     FOR EACH ROW EXECUTE FUNCTION handle_new_user();
   ```

### Deliverable:

- User can sign up as doctor or patient
- Login redirects to role-specific dashboard
- Database tables exist with proper RLS
- `mcp_supabase_generate_typescript_types` run to create `types/database.ts`

---

## Phase 2 — Dashboard Shells + Doctor Search

**Goal:** Build the patient and doctor dashboard layouts and the doctor search/browse page.

> **READ FIRST:** `.agents/skills/frontend-design/SKILL.md` — follow its aesthetic guidelines using our color palette.

### Steps:

1. **Dashboard layout** (`app/(dashboard)/layout.tsx`):
   - Responsive sidebar (collapsible on mobile) with role-aware navigation
   - Patient nav: Home, Find Doctor, My Appointments
   - Doctor nav: Home (Queue), Patients, Calendar, Settings
   - Top bar with avatar, user name, logout
   - Use `--color-light` as background, `--color-dark` for text

2. **Patient Home** (`app/(dashboard)/patient/page.tsx`):
   - Greeting card with name
   - Upcoming appointments list (from Supabase)
   - Quick action buttons: "See a Doctor" (primary CTA), "My Records"

3. **Doctor Home** (`app/(dashboard)/doctor/page.tsx`):
   - Today's patient queue with urgency color badges (🟢🟡🔴)
   - Each card shows: patient name, chief complaint, time, urgency
   - Cards link to patient detail page

4. **Doctor Search** (`app/(dashboard)/patient/doctors/page.tsx`):
   - Search bar (by name)
   - Filter by specialty
   - Grid of doctor cards: avatar, name, specialty, location, years_experience, "Book Appointment" button
   - Queries `profiles` JOIN `doctor_profiles` WHERE `role = 'doctor'` AND `is_accepting_patients = true`

5. **Seed data**: Create 2-3 dummy doctors via `mcp_supabase_execute_sql` for testing.
   - Must insert into both `auth.users` (via `supabase.auth.admin`) OR use the Supabase dashboard to create users, THEN insert `profiles` + `doctor_profiles` rows
   - Seed `doctor_profiles` with `specialty`, `bio`, `location`, `years_experience`, `is_accepting_patients = true`
   - Do NOT include `license_number` or `consultation_duration_minutes` — those columns do not exist

### Deliverable:

- Both dashboards render with sidebar navigation
- Doctor search shows doctor cards
- All pages use the design system colors consistently

---

## Phase 3 — Google Calendar Integration + Slot Booking

**Goal:** Allow doctors to connect Google Calendar. Patients can see free slots and book appointments.

### Steps:

1. **Google OAuth for doctors — already connected at signup:**
   - Doctors sign up via Google OAuth with Calendar scope (`https://www.googleapis.com/auth/calendar`)
   - `google_refresh_token` is captured at signup and stored in `doctor_profiles.google_refresh_token`
   - Settings page (`/doctor/settings`) should:
     - Show connected status (green badge if `google_refresh_token` IS NOT NULL)
     - Provide a "Reconnect Calendar" button that re-triggers Google OAuth with Calendar scope (for expired/revoked tokens)
     - Allow doctor to set/update `google_calendar_id` (their primary or work calendar ID, found at calendar.google.com → Settings)

2. **API: `/api/calendar/freebusy`** (`route.ts`):
   - Input: `doctor_id`, `date` (ISO string)
   - Fetch doctor's `google_refresh_token` from DB (service role)
   - Exchange refresh token for access token via Google token endpoint
   - Call Google Calendar `freebusy` API for the requested date
   - Derive free slots using `duration_minutes` from the appointment (default: 30 min) — note: `consultation_duration_minutes` does NOT exist on `doctor_profiles`
   - Return: `{ slots: [{ start: string, end: string }] }`

3. **API: `/api/calendar/book`** (`route.ts`):
   - Input: `doctor_id`, `patient_id`, `slot_start`, `slot_end`
   - Create Google Calendar event on doctor's calendar
   - Insert row into `appointments` table
   - Return: `{ appointment: {...}, google_event_id: string }`

4. **Slot Picker UI** (`components/appointments/slot-picker.tsx`):
   - Date picker component
   - On date select, fetch free slots from `/api/calendar/freebusy`
   - Display available time slots as clickable cards
   - Confirm booking → POST to `/api/calendar/book`
   - Show confirmation with appointment details

5. **Wire into Doctor Search:**
   - "Book Appointment" button on doctor card opens slot picker dialog/sheet

### Deliverable:

- Doctor can connect Google Calendar from settings
- Patient can browse free slots for a doctor by date
- Booking creates appointment in DB + Google Calendar event

---

## Phase 4 — Python LiveKit Triage Agent (Backend)

**Goal:** Build the Python LiveKit agent that conducts voice + video pre-consultation triage.

> **READ FIRST:** `.agents/skills/livekit-agents/SKILL.md` — follow every guideline, especially around doc verification and testing.
>
> **USE `mcp_context7_get-library-docs`** with library ID `/websites/livekit_io_agents` to verify ALL LiveKit API calls before writing them.

### Agent Architecture

The triage agent uses the **STT-LLM-TTS pipeline** with **video frame sampling**:

```
User speaks → Deepgram STT → GPT-4o (vision-enabled) → ElevenLabs/Cartesia TTS → Agent speaks
                                  ↑
                          Video frame appended to each turn
```

### Steps:

1. **Initialize Python project** (`agent/`):

   ```bash
   cd agent
   uv init
   uv add \
     "livekit-agents[silero,turn-detector,openai,deepgram,noise-cancellation]~=1.2" \
     "livekit-plugins-noise-cancellation~=0.2" \
     "python-dotenv" \
     "supabase"
   ```

2. **Create `agent/agent.py`** — main entrypoint:

   ```python
   from dotenv import load_dotenv
   from livekit.agents import AgentServer, cli
   load_dotenv(".env.local")

   server = AgentServer()

   # Register agents
   from agents.triage_agent import register_triage_agent
   register_triage_agent(server)

   if __name__ == "__main__":
       cli.run_app(server)
   ```

3. **Create `agent/agents/triage_agent.py`** — the core triage agent:

   Key behaviors:
   - Extends `Agent` class with video frame sampling (capture latest frame on each user turn via `on_user_turn_completed`)
   - System prompt instructs the agent to follow a structured triage script:
     1. Greet patient, confirm identity
     2. Ask chief complaint
     3. Ask duration and severity
     4. Ask about related symptoms
     5. Ask medical history
     6. Ask current medications
     7. Ask allergies
     8. If video is available, ask patient to show affected area
     9. Summarize findings back to patient
   - Agent has tool functions:
     - `mark_pain_location(region: str, intensity: int, description: str)` — sends data to frontend via LiveKit data channel

- `save_triage_notes(...)` — saves structured notes to Supabase `triage_records` (see column names below)
  - `generate_clinical_summary(notes: str)` — generates SOAP-style summary → stored as `ai_summary`
  - `complete_triage(urgency: str)` — marks appointment as `triage_complete`, sets `urgency_assessment`

4. **Create `agent/tools/`** — tool implementations:
   - `supabase_tools.py`: Initialize Supabase client with service role key. Functions to insert/update `triage_records` and `appointments`. Use these exact column names when writing to `triage_records`:
     ```python
     {
       "appointment_id": str,
       "patient_id": str,
       "doctor_id": str,
       "chief_complaint": str,
       "symptoms": list,            # [{name, severity, duration, notes}]
       "pain_locations": list,      # [{region, intensity, description}]
       "pain_scale": int,           # 1-10
       "duration_of_symptoms": str,
       "medications_taken": list,
       "allergies_reported": list,
       "vital_signs": dict,
       "follow_up_questions": list,
       "ai_summary": str,           # SOAP note (NOT ai_clinical_summary)
       "urgency_assessment": str,   # 'routine'|'urgent'|'emergency' (NOT ai_urgency_assessment)
       "transcript": str,           # (NOT ai_transcript)
       "recording_url": str,        # single URL (NOT video_snapshot_urls)
       "livekit_room_name": str,
     }
     ```
   - `body_map_tools.py`: Tool that sends pain location data back to the frontend via room data messages.
   - `summary_tools.py`: Uses GPT-4o to generate a SOAP note from the collected triage data.

5. **Create `agent/tests/test_triage_agent.py`** — at minimum:
   - Test that agent responds to a greeting
   - Test that `mark_pain_location` tool is called when patient mentions body part
   - Test that `complete_triage` saves data to Supabase

### LiveKit Agent Reference Code (verified from docs):

**Video frame sampling pattern:**

```python
import asyncio
from livekit import rtc
from livekit.agents import Agent, get_job_context
from livekit.agents.llm import ImageContent, ChatContext, ChatMessage

class TriageAgent(Agent):
    def __init__(self) -> None:
        self._latest_frame = None
        self._video_stream = None
        self._tasks = []
        super().__init__(instructions="...triage prompt...")

    async def on_enter(self):
        room = get_job_context().room
        remote_participant = list(room.remote_participants.values())[0]
        video_tracks = [
            pub.track for pub in list(remote_participant.track_publications.values())
            if pub.track.kind == rtc.TrackKind.KIND_VIDEO
        ]
        if video_tracks:
            self._create_video_stream(video_tracks[0])

        @room.on("track_subscribed")
        def on_track_subscribed(track, publication, participant):
            if track.kind == rtc.TrackKind.KIND_VIDEO:
                self._create_video_stream(track)

    async def on_user_turn_completed(self, turn_ctx: ChatContext, new_message: ChatMessage):
        if self._latest_frame:
            new_message.content.append(ImageContent(image=self._latest_frame))
            self._latest_frame = None

    def _create_video_stream(self, track):
        if self._video_stream is not None:
            self._video_stream.close()
        self._video_stream = rtc.VideoStream(track)
        async def read_stream():
            async for event in self._video_stream:
                self._latest_frame = event.frame
        task = asyncio.create_task(read_stream())
        task.add_done_callback(lambda t: self._tasks.remove(t))
        self._tasks.append(task)
```

**STT-LLM-TTS session setup:**

```python
from livekit.agents import AgentSession, room_io
from livekit.plugins import noise_cancellation, silero
from livekit.plugins.turn_detector.multilingual import MultilingualModel

session = AgentSession(
    stt="deepgram/nova-3:multi",
    llm="openai/gpt-4.1-mini",        # or "openai/gpt-4o" for vision
    tts="cartesia/sonic-3:...",
    vad=silero.VAD.load(),
    turn_detection=MultilingualModel(),
)

await session.start(
    room=ctx.room,
    agent=TriageAgent(),
    room_options=room_io.RoomOptions(
        audio_input=room_io.AudioInputOptions(
            noise_cancellation=noise_cancellation.BVC(),
        ),
    ),
)
```

### Deliverable:

- `cd agent && uv run agent.py dev` starts the agent
- Agent connects to LiveKit Cloud, joins rooms, conducts triage conversation
- Video frames are captured and sent to GPT-4o
- Triage data is saved to Supabase

---

## Phase 5 — Frontend Triage Room (LiveKit + Body Map)

**Goal:** Build the patient-facing triage call UI with LiveKit components and the interactive body map.

> **READ FIRST:** `.agents/skills/frontend-design/SKILL.md`

### Steps:

1. **API: `/api/livekit-token`** (`route.ts`):
   - Input: `appointment_id`, authenticated user
   - Generate a LiveKit access token for the room (room name = `triage-{appointment_id}`)
   - Include video + audio grants
   - Agent name metadata for agent dispatch
   - Return: `{ token, serverUrl, roomName }`

2. **Triage Room Page** (`app/(dashboard)/patient/triage/[appointmentId]/page.tsx`):
   - Fetch appointment details from Supabase
   - Call `/api/livekit-token` to get connection details
   - Render the `TriageRoom` component

3. **TriageRoom Component** (`components/triage/triage-room.tsx`):
   - Uses `<LiveKitRoom>` from `@livekit/components-react`
   - Layout: two-column on desktop, stacked on mobile
     - Left: Video feed (patient camera preview) + agent audio visualizer
     - Right: Body map + live transcript
   - Connect to room with token
   - Publish audio + video tracks
   - `<RoomAudioRenderer>` for agent audio playback
   - Agent status indicator (connecting / listening / speaking)

4. **Body Map Component** (`components/triage/body-map.tsx`):
   - Uses `react-body-highlighter` with `anterior` and `posterior` views
   - Patient can tap regions to mark pain locations
   - Agent-triggered pins via LiveKit data channel messages
   - Pain regions highlighted in red with intensity gradient
   - Selected regions listed below the map with labels

   ```tsx
   import Model, { IExerciseData } from "react-body-highlighter";

   // Anterior (front) and Posterior (back) views side by side
   // onClick handler toggles region selection
   // highlightedColors={["#ef4444"]} for pain red
   // Sync selections with agent via data channel
   ```

5. **Transcript Panel** (`components/triage/transcript-panel.tsx`):
   - Shows live transcript of the conversation using LiveKit transcription events
   - Auto-scrolls to bottom
   - Differentiates user vs agent messages

6. **Wire booking flow → triage:**
   - After patient books appointment, show "Start Pre-Consultation" button
   - Button navigates to `/patient/triage/{appointmentId}`
   - Updates appointment status to `triage_in_progress`

### Deliverable:

- Patient can enter triage room, see their camera, hear the agent
- Body map is interactive and pins can be placed
- Live transcript shows conversation
- Agent conducts the full triage flow

---

## Phase 6 — Doctor Clinical Summary Dashboard

**Goal:** Doctor sees AI-generated triage summaries for their upcoming patients.

### Steps:

1. **Doctor Queue** (`app/(dashboard)/doctor/page.tsx`):
   - Fetch today's appointments + triage records from Supabase
   - Render as urgency-sorted cards (emergency first, then urgent, then routine)
   - Each card: patient name, time, chief complaint, urgency badge
   - Click → navigate to patient detail

2. **Clinical Summary Page** (`app/(dashboard)/doctor/patients/[patientId]/page.tsx`):
   - Fetch patient profile + latest triage record
   - Display:
     - **Header:** Patient name, age, gender
     - **Urgency badge:** Color-coded (🟢🟡🔴)
     - **Chief Complaint:** Large text

- **AI Clinical Summary:** `triage_records.ai_summary` — SOAP note in a formatted card
  - **Urgency:** `triage_records.urgency_assessment` — color-coded badge
  - **Body Map View:** `triage_records.pain_locations` (JSONB array) — read-only highlighted body map
  - **Pain Scale:** `triage_records.pain_scale` (1-10)
  - **Symptoms Timeline:** `triage_records.symptoms` (JSONB array) — severity per symptom
  - **Medications & Allergies:** `triage_records.medications_taken` + `triage_records.allergies_reported`
  - **Transcript:** `triage_records.transcript` — expandable full conversation
  - If `recording_url` exists, show as a video/link

3. **Urgency Badge Component** (`components/doctor/urgency-badge.tsx`):
   - `routine` → green badge
   - `urgent` → yellow badge
   - `emergency` → red badge with pulse animation

4. **Real-time updates:**
   - Subscribe to Supabase realtime on `triage_records` table filtering on `doctor_id`
   - When `urgency_assessment` is set (triage completes), the doctor's queue auto-updates

### Deliverable:

- Doctor opens dashboard, sees today's patients sorted by urgency
- Clicking a patient shows the full AI-generated clinical summary
- Body map pain locations are visible
- Triage transcript is accessible

---

## Phase 7 — Voice Appointment Booking Agent

**Goal:** Add a LiveKit voice agent that can book appointments conversationally.

### Steps:

1. **Create `agent/agents/booking_agent.py`:**
   - Agent that helps patients find and book a doctor appointment via voice
   - Tools:
     - `search_doctors(specialty: str)` → queries Supabase
     - `check_doctor_availability(doctor_id: str, date: str)` → calls Next.js `/api/calendar/freebusy`
     - `book_appointment(doctor_id: str, slot_start: str)` → calls Next.js `/api/calendar/book`
   - Conversation flow:
     1. "What kind of doctor are you looking for?"
     2. "I found Dr. X and Dr. Y. Which one?"
     3. "When would you like to see them?"
     4. "I see these slots available: ..."
     5. "I've booked your appointment for [time] with Dr. [name]"

2. **Register booking agent** in `agent/agent.py` with a separate agent name.

3. **Create booking UI in patient dashboard:**
   - "Book via Voice Assistant" button
   - Opens a minimal LiveKit voice room (audio only, no video)
   - Agent guides patient through booking

### Deliverable:

- Patient can book appointments entirely through voice conversation
- Agent queries real doctor availability and confirms booking

---

## Phase 8 — PWA + Polish

**Goal:** Make it a proper PWA and polish the UI for demo.

### Steps:

1. **PWA Manifest** (`public/manifest.json`):

   ```json
   {
     "name": "MedPrep AI",
     "short_name": "MedPrep",
     "start_url": "/",
     "display": "standalone",
     "background_color": "#fbfcfe",
     "theme_color": "#1189c9",
     "icons": [...]
   }
   ```

2. **Service Worker** — basic cache-first for static assets.

3. **Next.js config** — add PWA headers, configure for Vercel.

4. **Polish pass** (use `frontend-design` skill):
   - Landing page with hero section explaining the product
   - Loading states and skeleton screens
   - Error boundaries
   - Toast notifications for booking confirmations
   - Smooth page transitions
   - Mobile responsiveness check on all pages

5. **Generate types:**
   - Run `mcp_supabase_generate_typescript_types` and save to `types/database.ts`

### Deliverable:

- App installs as PWA on mobile
- All pages are responsive and polished
- Landing page communicates the product clearly

---

## Quick Reference: Key Commands

```bash
# Frontend
pnpm dev                          # Start Next.js dev server
pnpm build                        # Production build

# Python Agent
cd agent
uv run agent.py dev               # Start agent in dev mode
uv run agent.py download-files    # Download model files (silero, noise-cancellation)
uv run pytest tests/              # Run agent tests

# Supabase Types (via MCP)
# Use mcp_supabase_generate_typescript_types → save to types/database.ts
```

---

## Demo Script (3 minutes)

1. **Patient opens PWA** → signs up → lands on patient dashboard
2. **Searches for a doctor** → finds a dermatologist → books an available slot
3. **Starts AI pre-consultation** → voice + video triage call begins
4. **Describes symptoms** → "I have a rash on my arm, here look" → shows arm on camera
5. **AI agent sees video** → asks follow-up questions → patient taps body map
6. **Triage completes** → agent summarizes findings, confirms appointment
7. **Switch to doctor view** → doctor opens dashboard → sees patient with urgency badge
8. **Doctor clicks patient** → full clinical summary, body map, transcript ready
9. **Key message:** "Zero documentation work. Doctor gets a complete case file before the patient walks in."

---

_End of build plan. Work through each phase sequentially. Mark DONE before moving on._
