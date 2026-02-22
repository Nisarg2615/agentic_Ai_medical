-- Add AI clinical analysis column to appointments
ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS consultation_analysis TEXT DEFAULT NULL;
