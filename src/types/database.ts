export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1";
  };
  public: {
    Tables: {
      appointments: {
        Row: {
          chief_complaint: string | null;
          consultation_analysis: string | null;
          consultation_transcript: Json | null;
          created_at: string | null;
          doctor_id: string;
          duration_minutes: number | null;
          google_event_id: string | null;
          id: string;
          livekit_room_name: string | null;
          notes: string | null;
          patient_id: string;
          scheduled_at: string;
          status: Database["public"]["Enums"]["appointment_status"] | null;
          updated_at: string | null;
          urgency: Database["public"]["Enums"]["urgency_level"] | null;
        };
        Insert: {
          chief_complaint?: string | null;
          consultation_analysis?: string | null;
          consultation_transcript?: Json | null;
          created_at?: string | null;
          doctor_id: string;
          duration_minutes?: number | null;
          google_event_id?: string | null;
          id?: string;
          livekit_room_name?: string | null;
          notes?: string | null;
          patient_id: string;
          scheduled_at: string;
          status?: Database["public"]["Enums"]["appointment_status"] | null;
          updated_at?: string | null;
          urgency?: Database["public"]["Enums"]["urgency_level"] | null;
        };
        Update: {
          chief_complaint?: string | null;
          consultation_analysis?: string | null;
          consultation_transcript?: Json | null;
          created_at?: string | null;
          doctor_id?: string;
          duration_minutes?: number | null;
          google_event_id?: string | null;
          id?: string;
          livekit_room_name?: string | null;
          notes?: string | null;
          patient_id?: string;
          scheduled_at?: string;
          status?: Database["public"]["Enums"]["appointment_status"] | null;
          updated_at?: string | null;
          urgency?: Database["public"]["Enums"]["urgency_level"] | null;
        };
        Relationships: [
          {
            foreignKeyName: "appointments_doctor_id_fkey";
            columns: ["doctor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_patient_id_fkey";
            columns: ["patient_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      doctor_profiles: {
        Row: {
          bio: string | null;
          google_calendar_id: string | null;
          google_refresh_token: string | null;
          id: string;
          is_accepting_patients: boolean | null;
          location: string | null;
          specialty: string;
          years_experience: number | null;
        };
        Insert: {
          bio?: string | null;
          google_calendar_id?: string | null;
          google_refresh_token?: string | null;
          id: string;
          is_accepting_patients?: boolean | null;
          location?: string | null;
          specialty: string;
          years_experience?: number | null;
        };
        Update: {
          bio?: string | null;
          google_calendar_id?: string | null;
          google_refresh_token?: string | null;
          id?: string;
          is_accepting_patients?: boolean | null;
          location?: string | null;
          specialty?: string;
          years_experience?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "doctor_profiles_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      patient_profiles: {
        Row: {
          allergies: string[] | null;
          blood_type: string | null;
          date_of_birth: string | null;
          emergency_contact_name: string | null;
          emergency_contact_phone: string | null;
          id: string;
          medical_history: string | null;
          medications: string[] | null;
        };
        Insert: {
          allergies?: string[] | null;
          blood_type?: string | null;
          date_of_birth?: string | null;
          emergency_contact_name?: string | null;
          emergency_contact_phone?: string | null;
          id: string;
          medical_history?: string | null;
          medications?: string[] | null;
        };
        Update: {
          allergies?: string[] | null;
          blood_type?: string | null;
          date_of_birth?: string | null;
          emergency_contact_name?: string | null;
          emergency_contact_phone?: string | null;
          id?: string;
          medical_history?: string | null;
          medications?: string[] | null;
        };
        Relationships: [
          {
            foreignKeyName: "patient_profiles_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string | null;
          full_name: string;
          id: string;
          phone: string | null;
          role: Database["public"]["Enums"]["user_role"];
          updated_at: string | null;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string | null;
          full_name: string;
          id: string;
          phone?: string | null;
          role: Database["public"]["Enums"]["user_role"];
          updated_at?: string | null;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string | null;
          full_name?: string;
          id?: string;
          phone?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          updated_at?: string | null;
        };
        Relationships: [];
      };
      triage_records: {
        Row: {
          ai_summary: string | null;
          allergies_reported: string[] | null;
          appointment_id: string;
          chief_complaint: string | null;
          created_at: string | null;
          doctor_id: string;
          duration_of_symptoms: string | null;
          follow_up_questions: Json | null;
          id: string;
          livekit_room_name: string | null;
          medications_taken: string[] | null;
          pain_locations: Json | null;
          pain_scale: number | null;
          patient_id: string;
          recording_url: string | null;
          symptoms: Json | null;
          transcript: string | null;
          urgency_assessment:
            | Database["public"]["Enums"]["urgency_level"]
            | null;
          vital_signs: Json | null;
        };
        Insert: {
          ai_summary?: string | null;
          allergies_reported?: string[] | null;
          appointment_id: string;
          chief_complaint?: string | null;
          created_at?: string | null;
          doctor_id: string;
          duration_of_symptoms?: string | null;
          follow_up_questions?: Json | null;
          id?: string;
          livekit_room_name?: string | null;
          medications_taken?: string[] | null;
          pain_locations?: Json | null;
          pain_scale?: number | null;
          patient_id: string;
          recording_url?: string | null;
          symptoms?: Json | null;
          transcript?: string | null;
          urgency_assessment?:
            | Database["public"]["Enums"]["urgency_level"]
            | null;
          vital_signs?: Json | null;
        };
        Update: {
          ai_summary?: string | null;
          allergies_reported?: string[] | null;
          appointment_id?: string;
          chief_complaint?: string | null;
          created_at?: string | null;
          doctor_id?: string;
          duration_of_symptoms?: string | null;
          follow_up_questions?: Json | null;
          id?: string;
          livekit_room_name?: string | null;
          medications_taken?: string[] | null;
          pain_locations?: Json | null;
          pain_scale?: number | null;
          patient_id?: string;
          recording_url?: string | null;
          symptoms?: Json | null;
          transcript?: string | null;
          urgency_assessment?:
            | Database["public"]["Enums"]["urgency_level"]
            | null;
          vital_signs?: Json | null;
        };
        Relationships: [
          {
            foreignKeyName: "triage_records_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "triage_records_doctor_id_fkey";
            columns: ["doctor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "triage_records_patient_id_fkey";
            columns: ["patient_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      patient_documents: {
        Row: {
          id: string;
          appointment_id: string;
          patient_id: string;
          file_name: string;
          file_path: string;
          file_size: number;
          mime_type: string;
          status: "uploading" | "processing" | "ready" | "error";
          created_at: string;
        };
        Insert: {
          id?: string;
          appointment_id: string;
          patient_id: string;
          file_name: string;
          file_path: string;
          file_size: number;
          mime_type?: string;
          status?: "uploading" | "processing" | "ready" | "error";
          created_at?: string;
        };
        Update: {
          id?: string;
          appointment_id?: string;
          patient_id?: string;
          file_name?: string;
          file_path?: string;
          file_size?: number;
          mime_type?: string;
          status?: "uploading" | "processing" | "ready" | "error";
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "patient_documents_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "patient_documents_patient_id_fkey";
            columns: ["patient_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      document_chunks: {
        Row: {
          id: string;
          document_id: string;
          patient_id: string;
          appointment_id: string;
          content: string;
          embedding: number[] | null;
          chunk_index: number;
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          document_id: string;
          patient_id: string;
          appointment_id: string;
          content: string;
          embedding?: number[] | null;
          chunk_index: number;
          metadata?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          document_id?: string;
          patient_id?: string;
          appointment_id?: string;
          content?: string;
          embedding?: number[] | null;
          chunk_index?: number;
          metadata?: Json | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "document_chunks_document_id_fkey";
            columns: ["document_id"];
            isOneToOne: false;
            referencedRelation: "patient_documents";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "document_chunks_patient_id_fkey";
            columns: ["patient_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "document_chunks_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      appointment_status:
        | "scheduled"
        | "triage_in_progress"
        | "triage_complete"
        | "in_consultation"
        | "completed"
        | "cancelled";
      urgency_level: "routine" | "urgent" | "emergency";
      user_role: "doctor" | "patient";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      appointment_status: [
        "scheduled",
        "triage_in_progress",
        "triage_complete",
        "in_consultation",
        "completed",
        "cancelled",
      ],
      urgency_level: ["routine", "urgent", "emergency"],
      user_role: ["doctor", "patient"],
    },
  },
} as const;
