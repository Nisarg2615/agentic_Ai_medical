export type {
  Database,
  Tables,
  TablesInsert,
  TablesUpdate,
  Enums,
} from "./database";

// Convenience row types
export type Profile = import("./database").Tables<"profiles">;
export type DoctorProfile = import("./database").Tables<"doctor_profiles">;
export type PatientProfile = import("./database").Tables<"patient_profiles">;
export type Appointment = import("./database").Tables<"appointments">;
export type TriageRecord = import("./database").Tables<"triage_records">;
export type PatientDocument = import("./database").Tables<"patient_documents">;
export type DocumentChunk = import("./database").Tables<"document_chunks">;

// Convenience enum types
export type UserRole = import("./database").Enums<"user_role">;
export type AppointmentStatus =
  import("./database").Enums<"appointment_status">;
export type UrgencyLevel = import("./database").Enums<"urgency_level">;
