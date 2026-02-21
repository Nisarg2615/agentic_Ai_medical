PS which the hackthon requires : 

This document details a product concept by **CAVISTA** for an AI-driven healthcare documentation tool. Here is the transcribed text from the image:

---

## **Themes - Category B**

### **Smart EMR & Diagnostic Assistant**

**Concept:**
A voice-first system that transforms clinician-patient interactions into structured data, diagnoses, and actionable insights—streamlining documentation and improving care quality.

---

### **Key Implementation Areas:**

* **Speech-to-Text Engine:** Convert clinician dictation or patient interviews into structured EMR entries.
* **AI-Powered Summarization:** Extract key vitals, symptoms, and diagnosis from documents.
* **ICD Code Mapping & Suggested Treatments:** Auto-tag conditions and recommend medications.
* **Patient-Friendly Summaries:** Translate medical jargon into understandable recovery plans.
* **Integration with Existing EMRs:** Lightweight plug-in or API-based model.

---

### **Use Cases:**

* Faster documentation during consultations
* Telehealth transcription and diagnosis support
* Emergency room triage documentation
* Multilingual support for a diverse patient population
* Compliance and audit-ready records generation

---

**© 2026 CAVISTA** | **[Social Media Icons] /Cavista**

my intial prompt : 
am not sure but lets take or think abotu thsi different route too : appoitnement scheduling and post operative recovery tracking app. 

doctor side login, pateint side login, search for doctor by name or ID.  simple right ? 

but this is how we will make it different. 
- on appointemtn bookign we will load our live agent with voice (multlingual) and video as livekit supports both, so elts take an example, this is how agent and user will q/a : 

User  -  I have psoraisis as you can see in the video, (livekit has video support / i think it just takes a snapshot) . 
AI Agent - i can see it clearly, from hwo many years do you face this disease ..... 
and the triage continues, the agent wont go ahead and prescribe medicines but it will rather take all the important notes for the doctor, make the process speedy and easy for docs. 

2. Dynamic appointment booking, we will take the doctors google calendar check for free slots. and it would be multilingual ofc again with livekit. and then after confirming will book the slots. 
chat bot can also be done but focus more on voice call appointment booking.

3. post presciption, we can have regular AI calls with the patient post treatment or during the treatment whcih will again be again by another livekit agent voice + video. this will be again notify doctor with the progress of a pateint. 

this would be a PWA, am sticking with next js, react, ts, livekit, vrcel ai sdk.

AI RESPONSE : 

This is actually a tighter, more demo-able idea than Route 1 — and the LiveKit vision capability you're thinking about is fully real and technically validated. Let me break this down properly.

***

## LiveKit Vision: What It Actually Does

This is the most important thing to verify before committing to Route 2. LiveKit **does support video frame capture for AI agents**, but there are two modes you need to understand: [docs.livekit](https://docs.livekit.io/agents/multimodality/vision/)

| Mode | How it works | Model required |
|---|---|---|
| **Frame sampling (STT-LLM-TTS)** | Captures latest video frame on each user conversation turn, attaches as image to the LLM prompt | Any vision-capable LLM (GPT-4o, Gemini 1.5)  [docs.livekit](https://docs.livekit.io/agents/multimodality/vision/) |
| **True live video** | Streams continuous frames (~1fps while speaking, 0.3fps otherwise) | Gemini Live or OpenAI Realtime API **only**  [github](https://github.com/livekit-examples/vision-demo) |

Your psoriasis example works perfectly with **frame sampling** — user says "I have psoriasis, can you see it?", agent captures the current frame, passes it to GPT-4o vision, and continues the conversation with that visual context. The official `livekit-examples/vision-demo` repo does exactly this using Gemini Live. The Python agent backend is the most mature path for this. [github](https://github.com/livekit-examples/vision-demo)

> ⚠️ Live video is Python-only right now in LiveKit Agents. `agents-js` (Node.js) exists but its multimodal vision capabilities are less mature. For your PWA (Next.js frontend), the split is: **Next.js for UI**, **Python LiveKit agent as the backend worker**. This is the standard architecture and Vercel Sandbox even has a documented pattern for spinning up Python LiveKit agents on-demand from a Next.js backend. [vercel](https://vercel.com/kb/guide/how-to-build-an-on-demand-voice-agent-with-vercel-sandbox)

***

## Route 1 vs Route 2: Honest Comparison

| Dimension | Route 1 (Preventive/Wearables) | Route 2 (Clinic AI Pre-consult) |
|---|---|---|
| **Buildability in hackathon** | Harder — expo prebuild, physical device, BLE polling | Easier — PWA, browser-based, no hardware |
| **Demo-ability** | Needs a wearable present | Anyone with a browser can demo it |
| **Wow moment** | "AI calls you before you collapse" | "AI sees your rash and briefs your doctor" |
| **Demographic clarity** | Diabetic adults + caregivers | Any patient + any outpatient clinic |
| **Technical novelty** | HuggingFace risk model + wearable sync | Vision + multilingual voice triage |
| **Complexity risk** | High (more failure points) | Medium |
| **Judge testability** | Low (needs wearable hardware) | High (open URL on phone) |

**Route 2 wins on buildability and demo-ability.** The video triage moment — AI seeing a skin condition during the call — is a stronger *live demo* than showing a risk score graph on a wearable sync.

***

## Making Route 2 Actually Win

The pitfall is that "appointment scheduling" sounds boring. You need to **reframe the product story** so the AI pre-consultation is the hero, not the calendar slot.

**Product name direction:** Something like *"Consult"* or *"PreVisit AI"* — position it as: *"The 10-minute AI interview that happens before every doctor visit, so your doctor gets a full picture in 60 seconds."*

**The three pillars that give it the wow:**

1. **AI Pre-Consult (the star)** — Multilingual voice + video agent that triages the patient before the appointment. Agent sees the video, asks structured follow-up questions, and **auto-generates a clinical notes summary** for the doctor. Doctor opens their dashboard and has a structured intake form already filled. This is a *real, documented pain point* — rushed consultations are a massive problem in Indian healthcare.

2. **Dynamic Slot Booking (the smart part)** — Agent checks the doctor's Google Calendar for free slots in real-time via tool call and books directly in the conversation. No forms, no back-and-forth.

3. **Recovery Check-in Calls (the retention hook)** — Post-visit, the agent calls the patient every N days, asks structured questions about symptoms and medication adherence, and updates the doctor's dashboard with progress notes. This is the "post-operative recovery" use case, but framed as routine recovery monitoring, not just surgery.

***

## Architecture for Next.js PWA

```
User (Browser PWA)
     │ WebRTC
     ▼
LiveKit Cloud Room
     │
     ├── Python Agent (hosted on Railway/Fly.io or Vercel Sandbox)
     │      ├── STT: Deepgram / Whisper
     │      ├── LLM: GPT-4o (vision-enabled) 
     │      ├── TTS: ElevenLabs (multilingual) / OpenAI TTS
     │      └── Tools:
     │             ├── check_doctor_availability(doctor_id, date)
     │             ├── book_appointment(slot, patient_id)
     │             ├── schedule_recovery_checkin(patient_id, frequency)
     │             └── generate_clinical_summary(triage_notes)
     │
     └── Next.js Backend (Vercel)
            ├── /api/livekit-token  (issues room tokens)
            ├── /api/calendar       (Google Calendar API proxy)
            └── Doctor Dashboard    (shows AI-generated summaries)
```


**Google Calendar for doctor slot detection** — you'll call the Calendar API's `freebusy` endpoint with the doctor's calendar ID to get occupied times, then derive free slots. The agent calls your Next.js API proxy, not Google directly, to keep credentials server-side.

***

## Cut from Scope

- **Doctor search by name/ID** — table-stakes, build it fast but don't demo it
- Full **post-operative tracking dashboard** with charts — mention it in pitch, don't build it
- **Multilingual at launch** — use a single language for the hackathon, call out multilingual as supported by architecture (ElevenLabs + Deepgram both support Hindi/Marathi)

The three-minute demo story should be: *patient opens app → starts voice+video call → AI triages them in their language → books the slot → doctor opens dashboard to see notes already filled.* That's a complete, judge-friendly narrative with a clear before/after.


Here's your complete, priority-ordered build plan. Think of it in three tiers: **must demo**, **makes it clinical**, and **makes it complete**.

***

## Tier 1 — Core Demo (Build First)

These are non-negotiable. If only these ship, you still have a winning demo.

1. **Doctor/Patient Auth + Profiles**
 - Doctor side: specialty, Google Calendar linked, patient queue dashboard
 - Patient side: basic health profile (age, known conditions, current meds)
 - Simple JWT auth, nothing fancy — timebox this hard

2. **AI Pre-Consult Voice + Video Triage Agent**
 - LiveKit room, Python agent backend, GPT-4o vision-enabled
 - Agent captures video frame when patient references a visible symptom
 - Structured triage script: chief complaint → duration → severity → history → medications
 - Multilingual architecture in place (Deepgram STT + ElevenLabs TTS), demo in English but call it out

3. **Interactive Body Map**
 - 2D front/back body silhouette rendered in the Next.js PWA during the triage call
 - Patient can tap to pin pain locations manually
 - LiveKit agent has a `mark_pain_location(region)` tool — auto-pins when patient says a body part verbally
 - Pins persist into the clinical summary

4. **Dynamic Slot Booking via Agent**
 - Agent calls `check_availability(doctor_id, preferred_date)` → queries Google Calendar `freebusy` API via Next.js proxy
 - Offers 2–3 free slots verbally → patient confirms by voice → `book_appointment()` tool writes the event to calendar
 - Confirmation shown on screen + calendar invite sent

***

## Tier 2 — Makes It Clinical (Build Second)

These transform the dashboard from a student project to a real clinical tool.

5. **AI-Generated Clinical Summary Card**
 - After triage call ends, LLM generates a structured SOAP-style note from transcript
 - Includes: chief complaint, symptom timeline, body map screenshot, voice stress score
 - Visible on doctor's dashboard per patient, before the appointment

6. **Urgency Triage Color Card**
 - LLM classifies patient as 🟢 Routine / 🟡 Urgent / 🔴 Emergency from triage output
 - Displayed prominently on the doctor's daily queue view
 - Doctor's dashboard looks like a real hospital triage board

7. **Ambient AI Scribe (During Consultation)**
 - Second LiveKit session opened during the actual doctor-patient visit — passive listener only
 - Auto-generates a structured SOAP note by the time the doctor closes the appointment
 - Doctor signs off with one tap, no manual documentation

***

## Tier 3 — Makes It Complete (Build Last / Polish)

These are the finishing details that make judges feel the product is production-ready.

8. **2-Minute Doctor Audio Briefing**
 - 2 minutes before each appointment, push notification fires with an auto-generated ElevenLabs TTS audio clip
 - Covers: patient name, chief complaint, urgency level, key symptom flags from pre-consult
 - Inline audio player in the notification — no app open required

9. **Recovery Check-in Calls (Post-Visit)**
 - Scheduled LiveKit agent voice calls to patient on Day 3, Day 7 post-appointment
 - Agent asks structured follow-up: symptom change, medication adherence, side effects
 - Generates a recovery progress note → pushes update to doctor dashboard

10. **Doctor Search by Name / ID**
 - Simple search UI, specialty filter
 - Leads into the booking flow — important UX but entirely routine to build

***

## The 3-Minute Demo Script

> Patient opens PWA → taps "See a Doctor" → starts voice+video triage call → describes symptoms + taps body map → agent books a slot via Google Calendar → call ends → doctor's dashboard shows pre-filled SOAP note + color urgency card → doctor joins consultation → ambient scribe listens → note auto-generated → doctor gets audio brief 2 mins before next patient.

That's the full loop. Every judge experiences the before (nothing filled, no notes, rushed doctor) and after (everything ready, zero manual work) in under 3 minutes.


