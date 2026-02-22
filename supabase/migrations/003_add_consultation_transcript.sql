-- Add consultation_transcript JSONB column to appointments table
-- Stores diarized doctor-patient conversation transcripts from the AI scribe feature
-- Format: array of { speaker: string, label: string, text: string, timestamp: number }
ALTER TABLE appointments
ADD COLUMN IF NOT EXISTS consultation_transcript JSONB DEFAULT NULL;

COMMENT ON COLUMN appointments.consultation_transcript IS
  'Diarized transcript from AI scribe. Array of {speaker, label, text, timestamp} objects.';
