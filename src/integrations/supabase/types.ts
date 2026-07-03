Initialising login role...
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      aesthetic_products_catalog: {
        Row: {
          brand: string | null
          clinic_id: string
          created_at: string | null
          default_dosage: number | null
          default_unit: string
          id: string
          is_active: boolean | null
          lot_tracking: boolean | null
          name: string
          type: string
          updated_at: string | null
        }
        Insert: {
          brand?: string | null
          clinic_id: string
          created_at?: string | null
          default_dosage?: number | null
          default_unit?: string
          id?: string
          is_active?: boolean | null
          lot_tracking?: boolean | null
          name: string
          type: string
          updated_at?: string | null
        }
        Update: {
          brand?: string | null
          clinic_id?: string
          created_at?: string | null
          default_dosage?: number | null
          default_unit?: string
          id?: string
          is_active?: boolean | null
          lot_tracking?: boolean | null
          name?: string
          type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aesthetic_products_catalog_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      anamnesis: {
        Row: {
          clinic_id: string
          content: Json
          created_at: string
          id: string
          patient_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          clinic_id: string
          content?: Json
          created_at?: string
          id?: string
          patient_id: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          clinic_id?: string
          content?: Json
          created_at?: string
          id?: string
          patient_id?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "anamnesis_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anamnesis_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      anamnesis_history: {
        Row: {
          anamnesis_id: string
          content: Json
          edited_at: string
          edited_by: string | null
          id: string
        }
        Insert: {
          anamnesis_id: string
          content: Json
          edited_at?: string
          edited_by?: string | null
          id?: string
        }
        Update: {
          anamnesis_id?: string
          content?: Json
          edited_at?: string
          edited_by?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anamnesis_history_anamnesis_id_fkey"
            columns: ["anamnesis_id"]
            isOneToOne: false
            referencedRelation: "anamnesis"
            referencedColumns: ["id"]
          },
        ]
      }
      api_access_logs: {
        Row: {
          api_key_id: string
          clinic_id: string
          created_at: string
          id: string
          ip_address: string | null
          method: string
          path: string
          response_time_ms: number | null
          status_code: number
          user_agent: string | null
        }
        Insert: {
          api_key_id: string
          clinic_id: string
          created_at?: string
          id?: string
          ip_address?: string | null
          method: string
          path: string
          response_time_ms?: number | null
          status_code: number
          user_agent?: string | null
        }
        Update: {
          api_key_id?: string
          clinic_id?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          method?: string
          path?: string
          response_time_ms?: number | null
          status_code?: number
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "api_access_logs_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_access_logs_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      api_keys: {
        Row: {
          clinic_id: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          is_active: boolean
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          rate_limit: number
          scopes: string[]
          updated_at: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          rate_limit?: number
          scopes?: string[]
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          rate_limit?: number
          scopes?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_keys_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      api_webhooks: {
        Row: {
          api_key_id: string
          clinic_id: string
          created_at: string
          events: string[]
          failure_count: number
          id: string
          is_active: boolean
          last_status_code: number | null
          last_triggered_at: string | null
          secret: string
          updated_at: string
          url: string
        }
        Insert: {
          api_key_id: string
          clinic_id: string
          created_at?: string
          events?: string[]
          failure_count?: number
          id?: string
          is_active?: boolean
          last_status_code?: number | null
          last_triggered_at?: string | null
          secret: string
          updated_at?: string
          url: string
        }
        Update: {
          api_key_id?: string
          clinic_id?: string
          created_at?: string
          events?: string[]
          failure_count?: number
          id?: string
          is_active?: boolean
          last_status_code?: number | null
          last_triggered_at?: string | null
          secret?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_webhooks_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_webhooks_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      appointment_notifications: {
        Row: {
          appointment_id: string
          channel: string
          clinic_id: string
          created_at: string
          error_message: string | null
          id: string
          message_content: string | null
          recipient_phone: string | null
          scheduled_for: string
          sent_at: string | null
          status: string
          type: string
        }
        Insert: {
          appointment_id: string
          channel?: string
          clinic_id: string
          created_at?: string
          error_message?: string | null
          id?: string
          message_content?: string | null
          recipient_phone?: string | null
          scheduled_for: string
          sent_at?: string | null
          status?: string
          type: string
        }
        Update: {
          appointment_id?: string
          channel?: string
          clinic_id?: string
          created_at?: string
          error_message?: string | null
          id?: string
          message_content?: string | null
          recipient_phone?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointment_notifications_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_notifications_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      appointment_status_history: {
        Row: {
          appointment_id: string
          changed_at: string
          changed_by: string | null
          from_status: string | null
          id: string
          notes: string | null
          to_status: string
        }
        Insert: {
          appointment_id: string
          changed_at?: string
          changed_by?: string | null
          from_status?: string | null
          id?: string
          notes?: string | null
          to_status: string
        }
        Update: {
          appointment_id?: string
          changed_at?: string
          changed_by?: string | null
          from_status?: string | null
          id?: string
          notes?: string | null
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointment_status_history_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          appointment_type: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          clinic_id: string
          created_at: string
          date: string
          duration_minutes: number | null
          google_calendar_id: string | null
          google_event_id: string | null
          id: string
          internal_notes: string | null
          notes: string | null
          patient_id: string | null
          professional_id: string | null
          reason: string | null
          status: string
          sync_source: string | null
          title: string | null
          type: string | null
          updated_at: string
        }
        Insert: {
          appointment_type?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          clinic_id: string
          created_at?: string
          date: string
          duration_minutes?: number | null
          google_calendar_id?: string | null
          google_event_id?: string | null
          id?: string
          internal_notes?: string | null
          notes?: string | null
          patient_id?: string | null
          professional_id?: string | null
          reason?: string | null
          status?: string
          sync_source?: string | null
          title?: string | null
          type?: string | null
          updated_at?: string
        }
        Update: {
          appointment_type?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          clinic_id?: string
          created_at?: string
          date?: string
          duration_minutes?: number | null
          google_calendar_id?: string | null
          google_event_id?: string | null
          id?: string
          internal_notes?: string | null
          notes?: string | null
          patient_id?: string | null
          professional_id?: string | null
          reason?: string | null
          status?: string
          sync_source?: string | null
          title?: string | null
          type?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_accounts: {
        Row: {
          account_number: string | null
          account_type: string
          agency: string | null
          bank_name: string
          clinic_id: string
          created_at: string
          current_balance: number
          id: string
          initial_balance: number
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          account_number?: string | null
          account_type?: string
          agency?: string | null
          bank_name: string
          clinic_id: string
          created_at?: string
          current_balance?: number
          id?: string
          initial_balance?: number
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          account_number?: string | null
          account_type?: string
          agency?: string | null
          bank_name?: string
          clinic_id?: string
          created_at?: string
          current_balance?: number
          id?: string
          initial_balance?: number
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_accounts_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_imports: {
        Row: {
          auto_matched: number
          bank_account_id: string
          clinic_id: string
          column_mapping: Json | null
          created_at: string
          file_name: string
          file_type: string
          id: string
          pending_match: number
          period_end: string
          period_start: string
          status: string
          total_transactions: number
        }
        Insert: {
          auto_matched?: number
          bank_account_id: string
          clinic_id: string
          column_mapping?: Json | null
          created_at?: string
          file_name: string
          file_type: string
          id?: string
          pending_match?: number
          period_end: string
          period_start: string
          status?: string
          total_transactions?: number
        }
        Update: {
          auto_matched?: number
          bank_account_id?: string
          clinic_id?: string
          column_mapping?: Json | null
          created_at?: string
          file_name?: string
          file_type?: string
          id?: string
          pending_match?: number
          period_end?: string
          period_start?: string
          status?: string
          total_transactions?: number
        }
        Relationships: [
          {
            foreignKeyName: "bank_imports_bank_account_id_fkey"
            columns: ["bank_account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_imports_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_transactions: {
        Row: {
          amount: number
          balance: number | null
          bank_account_id: string
          clinic_id: string
          created_at: string
          date: string
          description: string
          id: string
          ignore_reason: string | null
          import_id: string
          match_confidence: number | null
          matched_transaction_id: string | null
          raw_data: Json | null
          status: string
          type: string
        }
        Insert: {
          amount: number
          balance?: number | null
          bank_account_id: string
          clinic_id: string
          created_at?: string
          date: string
          description: string
          id?: string
          ignore_reason?: string | null
          import_id: string
          match_confidence?: number | null
          matched_transaction_id?: string | null
          raw_data?: Json | null
          status?: string
          type?: string
        }
        Update: {
          amount?: number
          balance?: number | null
          bank_account_id?: string
          clinic_id?: string
          created_at?: string
          date?: string
          description?: string
          id?: string
          ignore_reason?: string | null
          import_id?: string
          match_confidence?: number | null
          matched_transaction_id?: string | null
          raw_data?: Json | null
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_transactions_bank_account_id_fkey"
            columns: ["bank_account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transactions_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transactions_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "bank_imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transactions_matched_transaction_id_fkey"
            columns: ["matched_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      clinics: {
        Row: {
          address: string | null
          ai_webhook_url: string | null
          city: string | null
          cnpj: string | null
          corporate_group_id: string | null
          created_at: string
          email: string | null
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          phone: string | null
          settings: Json | null
          state: string | null
          status: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          ai_webhook_url?: string | null
          city?: string | null
          cnpj?: string | null
          corporate_group_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          phone?: string | null
          settings?: Json | null
          state?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          ai_webhook_url?: string | null
          city?: string | null
          cnpj?: string | null
          corporate_group_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          phone?: string | null
          settings?: Json | null
          state?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinics_corporate_group_id_fkey"
            columns: ["corporate_group_id"]
            isOneToOne: false
            referencedRelation: "corporate_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_templates: {
        Row: {
          clinic_id: string | null
          content_html: string
          created_at: string | null
          created_by: string | null
          id: string
          is_active: boolean
          procedure_type: string | null
          title: string
          updated_at: string | null
          version: number
        }
        Insert: {
          clinic_id?: string | null
          content_html: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean
          procedure_type?: string | null
          title: string
          updated_at?: string | null
          version?: number
        }
        Update: {
          clinic_id?: string | null
          content_html?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean
          procedure_type?: string | null
          title?: string
          updated_at?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "consent_templates_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      consultation_attachments: {
        Row: {
          clinic_id: string
          consultation_id: string
          created_at: string
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string
          id: string
          uploaded_by: string | null
        }
        Insert: {
          clinic_id: string
          consultation_id: string
          created_at?: string
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          id?: string
          uploaded_by?: string | null
        }
        Update: {
          clinic_id?: string
          consultation_id?: string
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consultation_attachments_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultation_attachments_consultation_id_fkey"
            columns: ["consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["id"]
          },
        ]
      }
      consultation_signatures: {
        Row: {
          clinic_id: string
          consultation_id: string
          created_at: string
          id: string
          ip_address: string | null
          signature_data: string
          signature_type: string | null
          signed_at: string
          signer_document: string | null
          signer_name: string
          signer_type: string
          user_agent: string | null
        }
        Insert: {
          clinic_id: string
          consultation_id: string
          created_at?: string
          id?: string
          ip_address?: string | null
          signature_data: string
          signature_type?: string | null
          signed_at?: string
          signer_document?: string | null
          signer_name: string
          signer_type: string
          user_agent?: string | null
        }
        Update: {
          clinic_id?: string
          consultation_id?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          signature_data?: string
          signature_type?: string | null
          signed_at?: string
          signer_document?: string | null
          signer_name?: string
          signer_type?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consultation_signatures_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultation_signatures_consultation_id_fkey"
            columns: ["consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["id"]
          },
        ]
      }
      consultation_timeline: {
        Row: {
          clinic_id: string
          consultation_id: string
          created_at: string
          created_by: string | null
          description: string
          event_type: string
          id: string
        }
        Insert: {
          clinic_id: string
          consultation_id: string
          created_at?: string
          created_by?: string | null
          description: string
          event_type: string
          id?: string
        }
        Update: {
          clinic_id?: string
          consultation_id?: string
          created_at?: string
          created_by?: string | null
          description?: string
          event_type?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "consultation_timeline_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultation_timeline_consultation_id_fkey"
            columns: ["consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["id"]
          },
        ]
      }
      consultations: {
        Row: {
          allergies: string | null
          appointment_id: string
          chief_complaint: string | null
          clinic_id: string
          conduct: string | null
          created_at: string
          current_medications: string | null
          diagnoses: Json | null
          exam_requests: string | null
          exams_requested: boolean
          financial_transaction_id: string | null
          finished_at: string | null
          history_current_disease: string | null
          id: string
          notes: string | null
          past_history: string | null
          patient_id: string | null
          patient_orientations: string | null
          payment_method: string | null
          payment_status: string
          physical_exam: Json | null
          physical_exam_general: string | null
          physical_exam_specific: string | null
          professional_id: string | null
          return_date: string | null
          return_needed: boolean
          started_at: string | null
          status: string
          updated_at: string
          value: number | null
        }
        Insert: {
          allergies?: string | null
          appointment_id: string
          chief_complaint?: string | null
          clinic_id: string
          conduct?: string | null
          created_at?: string
          current_medications?: string | null
          diagnoses?: Json | null
          exam_requests?: string | null
          exams_requested?: boolean
          financial_transaction_id?: string | null
          finished_at?: string | null
          history_current_disease?: string | null
          id?: string
          notes?: string | null
          past_history?: string | null
          patient_id?: string | null
          patient_orientations?: string | null
          payment_method?: string | null
          payment_status?: string
          physical_exam?: Json | null
          physical_exam_general?: string | null
          physical_exam_specific?: string | null
          professional_id?: string | null
          return_date?: string | null
          return_needed?: boolean
          started_at?: string | null
          status?: string
          updated_at?: string
          value?: number | null
        }
        Update: {
          allergies?: string | null
          appointment_id?: string
          chief_complaint?: string | null
          clinic_id?: string
          conduct?: string | null
          created_at?: string
          current_medications?: string | null
          diagnoses?: Json | null
          exam_requests?: string | null
          exams_requested?: boolean
          financial_transaction_id?: string | null
          finished_at?: string | null
          history_current_disease?: string | null
          id?: string
          notes?: string | null
          past_history?: string | null
          patient_id?: string | null
          patient_orientations?: string | null
          payment_method?: string | null
          payment_status?: string
          physical_exam?: Json | null
          physical_exam_general?: string | null
          physical_exam_specific?: string | null
          professional_id?: string | null
          return_date?: string | null
          return_needed?: boolean
          started_at?: string | null
          status?: string
          updated_at?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "consultations_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultations_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultations_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultations_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultations_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      corporate_groups: {
        Row: {
          cnpj: string | null
          created_at: string
          id: string
          logo_url: string | null
          name: string
          settings: Json | null
          updated_at: string
        }
        Insert: {
          cnpj?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          name: string
          settings?: Json | null
          updated_at?: string
        }
        Update: {
          cnpj?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          name?: string
          settings?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      dental_procedures_catalog: {
        Row: {
          category: string
          clinic_id: string
          code: string | null
          created_at: string
          default_price: number | null
          description: string | null
          duration_minutes: number | null
          face_required: boolean | null
          id: string
          is_active: boolean | null
          name: string
          subcategory: string | null
          tooth_required: boolean | null
          updated_at: string
        }
        Insert: {
          category?: string
          clinic_id: string
          code?: string | null
          created_at?: string
          default_price?: number | null
          description?: string | null
          duration_minutes?: number | null
          face_required?: boolean | null
          id?: string
          is_active?: boolean | null
          name: string
          subcategory?: string | null
          tooth_required?: boolean | null
          updated_at?: string
        }
        Update: {
          category?: string
          clinic_id?: string
          code?: string | null
          created_at?: string
          default_price?: number | null
          description?: string | null
          duration_minutes?: number | null
          face_required?: boolean | null
          id?: string
          is_active?: boolean | null
          name?: string
          subcategory?: string | null
          tooth_required?: boolean | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dental_procedures_catalog_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      emergency_contacts: {
        Row: {
          clinic_id: string
          created_at: string
          id: string
          name: string
          patient_id: string
          phone: string
          relationship: string | null
          updated_at: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          id?: string
          name: string
          patient_id: string
          phone: string
          relationship?: string | null
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          id?: string
          name?: string
          patient_id?: string
          phone?: string
          relationship?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "emergency_contacts_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "emergency_contacts_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      facial_protocol_history: {
        Row: {
          action: string
          created_at: string | null
          id: string
          performed_by: string | null
          point_data: Json | null
          protocol_id: string
        }
        Insert: {
          action: string
          created_at?: string | null
          id?: string
          performed_by?: string | null
          point_data?: Json | null
          protocol_id: string
        }
        Update: {
          action?: string
          created_at?: string | null
          id?: string
          performed_by?: string | null
          point_data?: Json | null
          protocol_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "facial_protocol_history_protocol_id_fkey"
            columns: ["protocol_id"]
            isOneToOne: false
            referencedRelation: "facial_protocols"
            referencedColumns: ["id"]
          },
        ]
      }
      facial_protocol_points: {
        Row: {
          created_at: string | null
          depth: string | null
          dosage: number
          face_view: string
          id: string
          notes: string | null
          product_id: string | null
          product_name: string
          protocol_id: string
          technique: string | null
          unit: string
          x_position: number
          y_position: number
          zone: string | null
        }
        Insert: {
          created_at?: string | null
          depth?: string | null
          dosage: number
          face_view: string
          id?: string
          notes?: string | null
          product_id?: string | null
          product_name: string
          protocol_id: string
          technique?: string | null
          unit?: string
          x_position: number
          y_position: number
          zone?: string | null
        }
        Update: {
          created_at?: string | null
          depth?: string | null
          dosage?: number
          face_view?: string
          id?: string
          notes?: string | null
          product_id?: string | null
          product_name?: string
          protocol_id?: string
          technique?: string | null
          unit?: string
          x_position?: number
          y_position?: number
          zone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "facial_protocol_points_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "aesthetic_products_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facial_protocol_points_protocol_id_fkey"
            columns: ["protocol_id"]
            isOneToOne: false
            referencedRelation: "facial_protocols"
            referencedColumns: ["id"]
          },
        ]
      }
      facial_protocols: {
        Row: {
          clinic_id: string
          consultation_id: string | null
          created_at: string | null
          created_by: string | null
          id: string
          notes: string | null
          patient_id: string
          professional_id: string | null
          protocol_type: string
          total_ml: number | null
          total_units: number | null
          updated_at: string | null
        }
        Insert: {
          clinic_id: string
          consultation_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          notes?: string | null
          patient_id: string
          professional_id?: string | null
          protocol_type?: string
          total_ml?: number | null
          total_units?: number | null
          updated_at?: string | null
        }
        Update: {
          clinic_id?: string
          consultation_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          notes?: string | null
          patient_id?: string
          professional_id?: string | null
          protocol_type?: string
          total_ml?: number | null
          total_units?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "facial_protocols_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facial_protocols_consultation_id_fkey"
            columns: ["consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facial_protocols_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facial_protocols_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_categories: {
        Row: {
          clinic_id: string
          color_hex: string
          created_at: string
          icon_name: string
          id: string
          is_active: boolean
          is_default: boolean
          keywords: string[]
          name: string
          type: string
          updated_at: string
        }
        Insert: {
          clinic_id: string
          color_hex?: string
          created_at?: string
          icon_name?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          keywords?: string[]
          name: string
          type: string
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          color_hex?: string
          created_at?: string
          icon_name?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          keywords?: string[]
          name?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_categories_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_goals: {
        Row: {
          clinic_id: string
          created_at: string
          description: string | null
          id: string
          period_end: string
          period_start: string
          period_type: string
          target_amount: number
          updated_at: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          description?: string | null
          id?: string
          period_end: string
          period_start: string
          period_type?: string
          target_amount?: number
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          description?: string | null
          id?: string
          period_end?: string
          period_start?: string
          period_type?: string
          target_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_goals_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_transactions: {
        Row: {
          amount: number
          appointment_id: string | null
          category: string | null
          clinic_id: string
          created_at: string
          date: string
          description: string | null
          due_date: string | null
          id: string
          notes: string | null
          payment_date: string | null
          payment_method: string | null
          status: string
          type: string
        }
        Insert: {
          amount?: number
          appointment_id?: string | null
          category?: string | null
          clinic_id: string
          created_at?: string
          date?: string
          description?: string | null
          due_date?: string | null
          id?: string
          notes?: string | null
          payment_date?: string | null
          payment_method?: string | null
          status?: string
          type?: string
        }
        Update: {
          amount?: number
          appointment_id?: string | null
          category?: string | null
          clinic_id?: string
          created_at?: string
          date?: string
          description?: string | null
          due_date?: string | null
          id?: string
          notes?: string | null
          payment_date?: string | null
          payment_method?: string | null
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_transactions_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      gallery_photos: {
        Row: {
          after_image_url: string
          before_image_url: string
          clinic_id: string
          consent_date: string | null
          consent_given: boolean
          created_at: string | null
          created_by: string | null
          days_after: number | null
          description: string | null
          id: string
          is_public: boolean | null
          patient_id: string
          procedure_type: string
          professional_id: string | null
          simulation_id: string | null
          tags: string[] | null
          treatment_date: string | null
          updated_at: string | null
        }
        Insert: {
          after_image_url: string
          before_image_url: string
          clinic_id: string
          consent_date?: string | null
          consent_given?: boolean
          created_at?: string | null
          created_by?: string | null
          days_after?: number | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          patient_id: string
          procedure_type: string
          professional_id?: string | null
          simulation_id?: string | null
          tags?: string[] | null
          treatment_date?: string | null
          updated_at?: string | null
        }
        Update: {
          after_image_url?: string
          before_image_url?: string
          clinic_id?: string
          consent_date?: string | null
          consent_given?: boolean
          created_at?: string | null
          created_by?: string | null
          days_after?: number | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          patient_id?: string
          procedure_type?: string
          professional_id?: string | null
          simulation_id?: string | null
          tags?: string[] | null
          treatment_date?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gallery_photos_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_photos_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_photos_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_photos_simulation_id_fkey"
            columns: ["simulation_id"]
            isOneToOne: false
            referencedRelation: "procedure_simulations"
            referencedColumns: ["id"]
          },
        ]
      }
      google_calendar_integrations: {
        Row: {
          access_token: string
          calendar_id: string
          channel_expiry: string | null
          channel_id: string | null
          channel_resource_id: string | null
          clinic_id: string
          connected_by: string
          created_at: string
          google_email: string
          id: string
          last_sync_at: string | null
          refresh_token: string
          sync_enabled: boolean
          sync_token: string | null
          timezone: string
          token_expiry: string
          updated_at: string
        }
        Insert: {
          access_token: string
          calendar_id?: string
          channel_expiry?: string | null
          channel_id?: string | null
          channel_resource_id?: string | null
          clinic_id: string
          connected_by: string
          created_at?: string
          google_email: string
          id?: string
          last_sync_at?: string | null
          refresh_token: string
          sync_enabled?: boolean
          sync_token?: string | null
          timezone?: string
          token_expiry: string
          updated_at?: string
        }
        Update: {
          access_token?: string
          calendar_id?: string
          channel_expiry?: string | null
          channel_id?: string | null
          channel_resource_id?: string | null
          clinic_id?: string
          connected_by?: string
          created_at?: string
          google_email?: string
          id?: string
          last_sync_at?: string | null
          refresh_token?: string
          sync_enabled?: boolean
          sync_token?: string | null
          timezone?: string
          token_expiry?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_calendar_integrations_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: true
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          anvisa_registration: string | null
          barcode: string | null
          category: string | null
          clinic_id: string
          cost_per_unit: number | null
          created_at: string
          delivery_days: number | null
          description: string | null
          expiry_date: string | null
          id: string
          ideal_quantity: number | null
          image_url: string | null
          is_controlled: boolean | null
          is_perishable: boolean | null
          location: string | null
          lot_number: string | null
          manufacturer: string | null
          min_quantity: number
          name: string
          ncm: string | null
          notes: string | null
          quantity: number
          sale_price: number | null
          sku: string | null
          subcategory: string | null
          supplier_id: string | null
          tags: string[] | null
          unit: string | null
          updated_at: string
        }
        Insert: {
          anvisa_registration?: string | null
          barcode?: string | null
          category?: string | null
          clinic_id: string
          cost_per_unit?: number | null
          created_at?: string
          delivery_days?: number | null
          description?: string | null
          expiry_date?: string | null
          id?: string
          ideal_quantity?: number | null
          image_url?: string | null
          is_controlled?: boolean | null
          is_perishable?: boolean | null
          location?: string | null
          lot_number?: string | null
          manufacturer?: string | null
          min_quantity?: number
          name: string
          ncm?: string | null
          notes?: string | null
          quantity?: number
          sale_price?: number | null
          sku?: string | null
          subcategory?: string | null
          supplier_id?: string | null
          tags?: string[] | null
          unit?: string | null
          updated_at?: string
        }
        Update: {
          anvisa_registration?: string | null
          barcode?: string | null
          category?: string | null
          clinic_id?: string
          cost_per_unit?: number | null
          created_at?: string
          delivery_days?: number | null
          description?: string | null
          expiry_date?: string | null
          id?: string
          ideal_quantity?: number | null
          image_url?: string | null
          is_controlled?: boolean | null
          is_perishable?: boolean | null
          location?: string | null
          lot_number?: string | null
          manufacturer?: string | null
          min_quantity?: number
          name?: string
          ncm?: string | null
          notes?: string | null
          quantity?: number
          sale_price?: number | null
          sku?: string | null
          subcategory?: string | null
          supplier_id?: string | null
          tags?: string[] | null
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          clinic_id: string
          created_at: string
          expiry_date: string | null
          id: string
          invoice_number: string | null
          invoice_url: string | null
          item_id: string
          lot_number: string | null
          movement_date: string
          movement_type: string
          notes: string | null
          performed_by: string | null
          quantity: number
          reason: string
          related_consultation_id: string | null
          supplier_id: string | null
          total_cost: number | null
          unit_cost: number | null
        }
        Insert: {
          clinic_id: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          invoice_number?: string | null
          invoice_url?: string | null
          item_id: string
          lot_number?: string | null
          movement_date?: string
          movement_type: string
          notes?: string | null
          performed_by?: string | null
          quantity: number
          reason: string
          related_consultation_id?: string | null
          supplier_id?: string | null
          total_cost?: number | null
          unit_cost?: number | null
        }
        Update: {
          clinic_id?: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          invoice_number?: string | null
          invoice_url?: string | null
          item_id?: string
          lot_number?: string | null
          movement_date?: string
          movement_type?: string
          notes?: string | null
          performed_by?: string | null
          quantity?: number
          reason?: string
          related_consultation_id?: string | null
          supplier_id?: string | null
          total_cost?: number | null
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_related_consultation_id_fkey"
            columns: ["related_consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_messages: {
        Row: {
          channel: string
          clinic_id: string
          content: string
          created_at: string
          direction: string
          forwarded_from_message_id: string | null
          id: string
          is_ai_generated: boolean
          lead_id: string
          media_url: string | null
          message_type: string
          reply_to_message_id: string | null
          sent_by: string | null
          status: string
          whatsapp_message_id: string | null
        }
        Insert: {
          channel?: string
          clinic_id: string
          content: string
          created_at?: string
          direction?: string
          forwarded_from_message_id?: string | null
          id?: string
          is_ai_generated?: boolean
          lead_id: string
          media_url?: string | null
          message_type?: string
          reply_to_message_id?: string | null
          sent_by?: string | null
          status?: string
          whatsapp_message_id?: string | null
        }
        Update: {
          channel?: string
          clinic_id?: string
          content?: string
          created_at?: string
          direction?: string
          forwarded_from_message_id?: string | null
          id?: string
          is_ai_generated?: boolean
          lead_id?: string
          media_url?: string | null
          message_type?: string
          reply_to_message_id?: string | null
          sent_by?: string | null
          status?: string
          whatsapp_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lead_messages_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_messages_forwarded_from_message_id_fkey"
            columns: ["forwarded_from_message_id"]
            isOneToOne: false
            referencedRelation: "lead_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_messages_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_messages_reply_to_message_id_fkey"
            columns: ["reply_to_message_id"]
            isOneToOne: false
            referencedRelation: "lead_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_notes: {
        Row: {
          clinic_id: string
          content: string
          created_at: string
          created_by: string | null
          id: string
          lead_id: string
        }
        Insert: {
          clinic_id: string
          content: string
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id: string
        }
        Update: {
          clinic_id?: string
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_notes_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_notes_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_timeline: {
        Row: {
          clinic_id: string
          created_at: string
          created_by: string | null
          description: string
          event_type: string
          id: string
          lead_id: string
          metadata: Json | null
        }
        Insert: {
          clinic_id: string
          created_at?: string
          created_by?: string | null
          description: string
          event_type: string
          id?: string
          lead_id: string
          metadata?: Json | null
        }
        Update: {
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          description?: string
          event_type?: string
          id?: string
          lead_id?: string
          metadata?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "lead_timeline_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_timeline_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          ai_enabled: boolean
          assigned_to: string | null
          chat_link: string | null
          clinic_id: string
          conversion_probability: number
          converted_patient_id: string | null
          created_at: string
          email: string | null
          estimated_value: number
          expected_conversion_date: string | null
          id: string
          last_interaction_at: string
          last_message_content: string | null
          last_message_direction: string | null
          loss_reason: string | null
          name: string
          notes: string | null
          objections: string | null
          phone: string | null
          pipeline_id: string | null
          priority: string
          services_of_interest: string[]
          source: string | null
          stage: string | null
          status: string
          unread_messages: number
          updated_at: string
        }
        Insert: {
          ai_enabled?: boolean
          assigned_to?: string | null
          chat_link?: string | null
          clinic_id: string
          conversion_probability?: number
          converted_patient_id?: string | null
          created_at?: string
          email?: string | null
          estimated_value?: number
          expected_conversion_date?: string | null
          id?: string
          last_interaction_at?: string
          last_message_content?: string | null
          last_message_direction?: string | null
          loss_reason?: string | null
          name: string
          notes?: string | null
          objections?: string | null
          phone?: string | null
          pipeline_id?: string | null
          priority?: string
          services_of_interest?: string[]
          source?: string | null
          stage?: string | null
          status?: string
          unread_messages?: number
          updated_at?: string
        }
        Update: {
          ai_enabled?: boolean
          assigned_to?: string | null
          chat_link?: string | null
          clinic_id?: string
          conversion_probability?: number
          converted_patient_id?: string | null
          created_at?: string
          email?: string | null
          estimated_value?: number
          expected_conversion_date?: string | null
          id?: string
          last_interaction_at?: string
          last_message_content?: string | null
          last_message_direction?: string | null
          loss_reason?: string | null
          name?: string
          notes?: string | null
          objections?: string | null
          phone?: string | null
          pipeline_id?: string | null
          priority?: string
          services_of_interest?: string[]
          source?: string | null
          stage?: string | null
          status?: string
          unread_messages?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_converted_patient_id_fkey"
            columns: ["converted_patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          clinic_id: string
          created_at: string
          emoji: string
          id: string
          message_id: string
          reacted_by: string | null
          whatsapp_message_id: string | null
        }
        Insert: {
          clinic_id: string
          created_at?: string
          emoji: string
          id?: string
          message_id: string
          reacted_by?: string | null
          whatsapp_message_id?: string | null
        }
        Update: {
          clinic_id?: string
          created_at?: string
          emoji?: string
          id?: string
          message_id?: string
          reacted_by?: string | null
          whatsapp_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "lead_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_templates: {
        Row: {
          clinic_id: string
          created_at: string
          id: string
          is_enabled: boolean
          template_text: string
          type: string
          updated_at: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          id?: string
          is_enabled?: boolean
          template_text: string
          type: string
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          id?: string
          is_enabled?: boolean
          template_text?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_templates_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      odontogram_history: {
        Row: {
          action: string
          created_at: string
          face: string | null
          id: string
          new_condition: string | null
          new_material: string | null
          odontogram_id: string
          old_condition: string | null
          old_material: string | null
          performed_by: string | null
          tooth_number: string | null
        }
        Insert: {
          action: string
          created_at?: string
          face?: string | null
          id?: string
          new_condition?: string | null
          new_material?: string | null
          odontogram_id: string
          old_condition?: string | null
          old_material?: string | null
          performed_by?: string | null
          tooth_number?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          face?: string | null
          id?: string
          new_condition?: string | null
          new_material?: string | null
          odontogram_id?: string
          old_condition?: string | null
          old_material?: string | null
          performed_by?: string | null
          tooth_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "odontogram_history_odontogram_id_fkey"
            columns: ["odontogram_id"]
            isOneToOne: false
            referencedRelation: "odontograms"
            referencedColumns: ["id"]
          },
        ]
      }
      odontograms: {
        Row: {
          clinic_id: string
          created_at: string
          id: string
          notes: string | null
          patient_id: string
          type: string
          updated_at: string
          version: number | null
        }
        Insert: {
          clinic_id: string
          created_at?: string
          id?: string
          notes?: string | null
          patient_id: string
          type?: string
          updated_at?: string
          version?: number | null
        }
        Update: {
          clinic_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          patient_id?: string
          type?: string
          updated_at?: string
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "odontograms_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "odontograms_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_consents: {
        Row: {
          clinic_id: string
          consultation_id: string | null
          created_at: string | null
          id: string
          ip_address: string | null
          patient_id: string
          pdf_url: string | null
          professional_id: string | null
          rendered_content_html: string
          revoked_at: string | null
          revoked_reason: string | null
          signature_image_url: string
          signed_at: string
          template_id: string | null
          user_agent: string | null
          witness_name: string | null
        }
        Insert: {
          clinic_id: string
          consultation_id?: string | null
          created_at?: string | null
          id?: string
          ip_address?: string | null
          patient_id: string
          pdf_url?: string | null
          professional_id?: string | null
          rendered_content_html: string
          revoked_at?: string | null
          revoked_reason?: string | null
          signature_image_url: string
          signed_at?: string
          template_id?: string | null
          user_agent?: string | null
          witness_name?: string | null
        }
        Update: {
          clinic_id?: string
          consultation_id?: string | null
          created_at?: string | null
          id?: string
          ip_address?: string | null
          patient_id?: string
          pdf_url?: string | null
          professional_id?: string | null
          rendered_content_html?: string
          revoked_at?: string | null
          revoked_reason?: string | null
          signature_image_url?: string
          signed_at?: string
          template_id?: string | null
          user_agent?: string | null
          witness_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_consents_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_consents_consultation_id_fkey"
            columns: ["consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_consents_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_consents_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_consents_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "consent_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_exams: {
        Row: {
          clinic_id: string
          created_at: string
          exam_date: string
          exam_type: string
          file_name: string | null
          file_size: number | null
          file_url: string | null
          id: string
          observations: string | null
          patient_id: string
          requesting_doctor: string | null
          updated_at: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          exam_date?: string
          exam_type: string
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          observations?: string | null
          patient_id: string
          requesting_doctor?: string | null
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          exam_date?: string
          exam_type?: string
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          observations?: string | null
          patient_id?: string
          requesting_doctor?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_exams_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_exams_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_insurance: {
        Row: {
          card_image_urls: string[] | null
          card_number: string | null
          clinic_id: string
          created_at: string
          expiry_date: string | null
          id: string
          patient_id: string
          plan_type: string | null
          provider: string
          updated_at: string
        }
        Insert: {
          card_image_urls?: string[] | null
          card_number?: string | null
          clinic_id: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          patient_id: string
          plan_type?: string | null
          provider: string
          updated_at?: string
        }
        Update: {
          card_image_urls?: string[] | null
          card_number?: string | null
          clinic_id?: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          patient_id?: string
          plan_type?: string | null
          provider?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_insurance_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_insurance_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_recalls: {
        Row: {
          appointment_id: string | null
          clinic_id: string
          created_at: string
          description: string | null
          due_date: string
          id: string
          interval_months: number | null
          notes: string | null
          notified_at: string | null
          patient_id: string
          professional_id: string | null
          recall_type: string
          status: string
          updated_at: string
        }
        Insert: {
          appointment_id?: string | null
          clinic_id: string
          created_at?: string
          description?: string | null
          due_date: string
          id?: string
          interval_months?: number | null
          notes?: string | null
          notified_at?: string | null
          patient_id: string
          professional_id?: string | null
          recall_type: string
          status?: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          clinic_id?: string
          created_at?: string
          description?: string | null
          due_date?: string
          id?: string
          interval_months?: number | null
          notes?: string | null
          notified_at?: string | null
          patient_id?: string
          professional_id?: string | null
          recall_type?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_recalls_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_recalls_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_recalls_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          address: string | null
          address_complement: string | null
          address_number: string | null
          cep: string | null
          city: string | null
          clinic_id: string
          cpf: string | null
          created_at: string
          date_of_birth: string | null
          email: string | null
          full_name: string
          gender: string | null
          id: string
          insurance_name: string | null
          insurance_number: string | null
          marital_status: string | null
          neighborhood: string | null
          notes: string | null
          phone: string | null
          photo_url: string | null
          rg: string | null
          secondary_phone: string | null
          state: string | null
          status: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          address_complement?: string | null
          address_number?: string | null
          cep?: string | null
          city?: string | null
          clinic_id: string
          cpf?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          full_name: string
          gender?: string | null
          id?: string
          insurance_name?: string | null
          insurance_number?: string | null
          marital_status?: string | null
          neighborhood?: string | null
          notes?: string | null
          phone?: string | null
          photo_url?: string | null
          rg?: string | null
          secondary_phone?: string | null
          state?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          address_complement?: string | null
          address_number?: string | null
          cep?: string | null
          city?: string | null
          clinic_id?: string
          cpf?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          full_name?: string
          gender?: string | null
          id?: string
          insurance_name?: string | null
          insurance_number?: string | null
          marital_status?: string | null
          neighborhood?: string | null
          notes?: string | null
          phone?: string | null
          photo_url?: string | null
          rg?: string | null
          secondary_phone?: string | null
          state?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patients_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_alert_settings: {
        Row: {
          advance_days: number[]
          alerts_enabled: boolean
          channels: string[]
          clinic_id: string
          created_at: string
          id: string
          send_hour: number
          updated_at: string
        }
        Insert: {
          advance_days?: number[]
          alerts_enabled?: boolean
          channels?: string[]
          clinic_id: string
          created_at?: string
          id?: string
          send_hour?: number
          updated_at?: string
        }
        Update: {
          advance_days?: number[]
          alerts_enabled?: boolean
          channels?: string[]
          clinic_id?: string
          created_at?: string
          id?: string
          send_hour?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_alert_settings_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: true
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_alerts: {
        Row: {
          alert_level: string
          alert_type: string
          channel: string
          clinic_id: string
          created_at: string
          id: string
          message_content: string | null
          read_at: string | null
          sent_at: string | null
          status: string
          transaction_id: string
        }
        Insert: {
          alert_level: string
          alert_type: string
          channel?: string
          clinic_id: string
          created_at?: string
          id?: string
          message_content?: string | null
          read_at?: string | null
          sent_at?: string | null
          status?: string
          transaction_id: string
        }
        Update: {
          alert_level?: string
          alert_type?: string
          channel?: string
          clinic_id?: string
          created_at?: string
          id?: string
          message_content?: string | null
          read_at?: string | null
          sent_at?: string | null
          status?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_alerts_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_alerts_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          asaas_payment_id: string | null
          billing_type: string | null
          clinic_id: string
          created_at: string
          id: string
          status: string
          subscription_id: string | null
        }
        Insert: {
          amount: number
          asaas_payment_id?: string | null
          billing_type?: string | null
          clinic_id: string
          created_at?: string
          id?: string
          status: string
          subscription_id?: string | null
        }
        Update: {
          amount?: number
          asaas_payment_id?: string | null
          billing_type?: string | null
          clinic_id?: string
          created_at?: string
          id?: string
          status?: string
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_signups: {
        Row: {
          asaas_customer_id: string | null
          clinic_name: string
          cnpj: string | null
          created_at: string
          email: string
          expires_at: string
          full_name: string
          id: string
          password_hash: string
          phone: string | null
          plan_slug: string
          status: string
        }
        Insert: {
          asaas_customer_id?: string | null
          clinic_name: string
          cnpj?: string | null
          created_at?: string
          email: string
          expires_at?: string
          full_name: string
          id?: string
          password_hash: string
          phone?: string | null
          plan_slug: string
          status?: string
        }
        Update: {
          asaas_customer_id?: string | null
          clinic_name?: string
          cnpj?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          full_name?: string
          id?: string
          password_hash?: string
          phone?: string | null
          plan_slug?: string
          status?: string
        }
        Relationships: []
      }
      pipeline_stages: {
        Row: {
          clinic_id: string
          color: string
          created_at: string
          id: string
          is_default: boolean
          name: string
          pipeline_id: string
          position: number
          stage_type: string
        }
        Insert: {
          clinic_id: string
          color?: string
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
          pipeline_id: string
          position: number
          stage_type?: string
        }
        Update: {
          clinic_id?: string
          color?: string
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          pipeline_id?: string
          position?: number
          stage_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_stages_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pipeline_stages_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      pipelines: {
        Row: {
          clinic_id: string
          color: string | null
          created_at: string | null
          description: string | null
          id: string
          is_default: boolean | null
          name: string
          position: number | null
          updated_at: string | null
        }
        Insert: {
          clinic_id: string
          color?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_default?: boolean | null
          name: string
          position?: number | null
          updated_at?: string | null
        }
        Update: {
          clinic_id?: string
          color?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          position?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pipelines_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      prescriptions: {
        Row: {
          appointment_id: string | null
          clinic_id: string
          consultation_id: string | null
          created_at: string
          general_notes: string | null
          id: string
          medications: Json | null
          patient_id: string
          pdf_url: string | null
          professional_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          appointment_id?: string | null
          clinic_id: string
          consultation_id?: string | null
          created_at?: string
          general_notes?: string | null
          id?: string
          medications?: Json | null
          patient_id: string
          pdf_url?: string | null
          professional_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          clinic_id?: string
          consultation_id?: string | null
          created_at?: string
          general_notes?: string | null
          id?: string
          medications?: Json | null
          patient_id?: string
          pdf_url?: string | null
          professional_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prescriptions_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_consultation_id_fkey"
            columns: ["consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      procedure_simulations: {
        Row: {
          clinic_id: string
          created_at: string | null
          created_by: string | null
          error_message: string | null
          face_view: string | null
          fal_request_id: string | null
          id: string
          mask_image_url: string | null
          notes: string | null
          original_image_url: string
          patient_id: string
          procedure_type: string | null
          prompt: string
          result_image_url: string | null
          status: string
          updated_at: string | null
        }
        Insert: {
          clinic_id: string
          created_at?: string | null
          created_by?: string | null
          error_message?: string | null
          face_view?: string | null
          fal_request_id?: string | null
          id?: string
          mask_image_url?: string | null
          notes?: string | null
          original_image_url: string
          patient_id: string
          procedure_type?: string | null
          prompt: string
          result_image_url?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          clinic_id?: string
          created_at?: string | null
          created_by?: string | null
          error_message?: string | null
          face_view?: string | null
          fal_request_id?: string | null
          id?: string
          mask_image_url?: string | null
          notes?: string | null
          original_image_url?: string
          patient_id?: string
          procedure_type?: string | null
          prompt?: string
          result_image_url?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "procedure_simulations_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_simulations_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_certifications: {
        Row: {
          certificate_url: string | null
          clinic_id: string
          created_at: string
          id: string
          issue_year: number | null
          issuing_organization: string | null
          professional_id: string
          title: string
        }
        Insert: {
          certificate_url?: string | null
          clinic_id: string
          created_at?: string
          id?: string
          issue_year?: number | null
          issuing_organization?: string | null
          professional_id: string
          title: string
        }
        Update: {
          certificate_url?: string | null
          clinic_id?: string
          created_at?: string
          id?: string
          issue_year?: number | null
          issuing_organization?: string | null
          professional_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_certifications_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_certifications_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_registrations: {
        Row: {
          clinic_id: string
          council: string
          created_at: string
          id: string
          is_primary: boolean | null
          professional_id: string
          registration_number: string
          rqe: string | null
          state: string
        }
        Insert: {
          clinic_id: string
          council: string
          created_at?: string
          id?: string
          is_primary?: boolean | null
          professional_id: string
          registration_number: string
          rqe?: string | null
          state: string
        }
        Update: {
          clinic_id?: string
          council?: string
          created_at?: string
          id?: string
          is_primary?: boolean | null
          professional_id?: string
          registration_number?: string
          rqe?: string | null
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_registrations_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_registrations_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_schedules: {
        Row: {
          break_end_time: string | null
          break_start_time: string | null
          clinic_id: string
          created_at: string
          day_of_week: number
          end_time: string | null
          id: string
          is_working: boolean | null
          professional_id: string
          start_time: string | null
          updated_at: string
        }
        Insert: {
          break_end_time?: string | null
          break_start_time?: string | null
          clinic_id: string
          created_at?: string
          day_of_week: number
          end_time?: string | null
          id?: string
          is_working?: boolean | null
          professional_id: string
          start_time?: string | null
          updated_at?: string
        }
        Update: {
          break_end_time?: string | null
          break_start_time?: string | null
          clinic_id?: string
          created_at?: string
          day_of_week?: number
          end_time?: string | null
          id?: string
          is_working?: boolean | null
          professional_id?: string
          start_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_schedules_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_schedules_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      professionals: {
        Row: {
          accepted_insurances: string[] | null
          accepts_insurance: boolean | null
          accepts_new_patients: boolean | null
          accepts_private: boolean | null
          address: Json | null
          allows_online_booking: boolean | null
          appointments_interval: number | null
          biography: string | null
          birth_date: string | null
          clinic_id: string
          color_hex: string | null
          cpf: string | null
          created_at: string
          daily_appointment_limit: number | null
          default_appointment_duration: number | null
          default_price: number | null
          education: Json | null
          email_personal: string | null
          email_professional: string | null
          employment_type: string | null
          full_name: string | null
          gender: string | null
          id: string
          inactivated_at: string | null
          inactive_notes: string | null
          inactive_reason: string | null
          internal_notes: string | null
          is_active: boolean
          languages: string[] | null
          marital_status: string | null
          name: string
          payment_fixed_amount: number | null
          payment_model: string | null
          payment_monthly_salary: number | null
          payment_notes: string | null
          payment_percentage: number | null
          payment_room_rental: number | null
          phone_primary: string | null
          phone_secondary: string | null
          photo_url: string | null
          prices_by_specialty: Json | null
          prices_by_type: Json | null
          primary_specialty: string | null
          professional_interests: string | null
          professional_type: string | null
          rg: string | null
          show_on_website: boolean | null
          specialties: string[] | null
          specialty: string | null
          started_at: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          accepted_insurances?: string[] | null
          accepts_insurance?: boolean | null
          accepts_new_patients?: boolean | null
          accepts_private?: boolean | null
          address?: Json | null
          allows_online_booking?: boolean | null
          appointments_interval?: number | null
          biography?: string | null
          birth_date?: string | null
          clinic_id: string
          color_hex?: string | null
          cpf?: string | null
          created_at?: string
          daily_appointment_limit?: number | null
          default_appointment_duration?: number | null
          default_price?: number | null
          education?: Json | null
          email_personal?: string | null
          email_professional?: string | null
          employment_type?: string | null
          full_name?: string | null
          gender?: string | null
          id?: string
          inactivated_at?: string | null
          inactive_notes?: string | null
          inactive_reason?: string | null
          internal_notes?: string | null
          is_active?: boolean
          languages?: string[] | null
          marital_status?: string | null
          name: string
          payment_fixed_amount?: number | null
          payment_model?: string | null
          payment_monthly_salary?: number | null
          payment_notes?: string | null
          payment_percentage?: number | null
          payment_room_rental?: number | null
          phone_primary?: string | null
          phone_secondary?: string | null
          photo_url?: string | null
          prices_by_specialty?: Json | null
          prices_by_type?: Json | null
          primary_specialty?: string | null
          professional_interests?: string | null
          professional_type?: string | null
          rg?: string | null
          show_on_website?: boolean | null
          specialties?: string[] | null
          specialty?: string | null
          started_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          accepted_insurances?: string[] | null
          accepts_insurance?: boolean | null
          accepts_new_patients?: boolean | null
          accepts_private?: boolean | null
          address?: Json | null
          allows_online_booking?: boolean | null
          appointments_interval?: number | null
          biography?: string | null
          birth_date?: string | null
          clinic_id?: string
          color_hex?: string | null
          cpf?: string | null
          created_at?: string
          daily_appointment_limit?: number | null
          default_appointment_duration?: number | null
          default_price?: number | null
          education?: Json | null
          email_personal?: string | null
          email_professional?: string | null
          employment_type?: string | null
          full_name?: string | null
          gender?: string | null
          id?: string
          inactivated_at?: string | null
          inactive_notes?: string | null
          inactive_reason?: string | null
          internal_notes?: string | null
          is_active?: boolean
          languages?: string[] | null
          marital_status?: string | null
          name?: string
          payment_fixed_amount?: number | null
          payment_model?: string | null
          payment_monthly_salary?: number | null
          payment_notes?: string | null
          payment_percentage?: number | null
          payment_room_rental?: number | null
          phone_primary?: string | null
          phone_secondary?: string | null
          photo_url?: string | null
          prices_by_specialty?: Json | null
          prices_by_type?: Json | null
          primary_specialty?: string | null
          professional_interests?: string | null
          professional_type?: string | null
          rg?: string | null
          show_on_website?: boolean | null
          specialties?: string[] | null
          specialty?: string | null
          started_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "professionals_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active_clinic_id: string | null
          avatar_url: string | null
          clinic_id: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          active_clinic_id?: string | null
          avatar_url?: string | null
          clinic_id?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active_clinic_id?: string | null
          avatar_url?: string | null
          clinic_id?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_active_clinic_id_fkey"
            columns: ["active_clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_order_items: {
        Row: {
          id: string
          item_id: string
          order_id: string
          quantity: number
          total_cost: number | null
          unit_cost: number | null
        }
        Insert: {
          id?: string
          item_id: string
          order_id: string
          quantity: number
          total_cost?: number | null
          unit_cost?: number | null
        }
        Update: {
          id?: string
          item_id?: string
          order_id?: string
          quantity?: number
          total_cost?: number | null
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          clinic_id: string
          created_at: string
          created_by: string | null
          expected_delivery_date: string | null
          id: string
          notes: string | null
          received_date: string | null
          status: string
          supplier_id: string | null
          total_amount: number | null
          updated_at: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          created_by?: string | null
          expected_delivery_date?: string | null
          id?: string
          notes?: string | null
          received_date?: string | null
          status?: string
          supplier_id?: string | null
          total_amount?: number | null
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          expected_delivery_date?: string | null
          id?: string
          notes?: string | null
          received_date?: string | null
          status?: string
          supplier_id?: string | null
          total_amount?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_blocks: {
        Row: {
          block_type: string
          clinic_id: string
          created_at: string
          created_by: string | null
          end_date: string
          end_time: string | null
          id: string
          is_all_day: boolean | null
          professional_id: string
          reason: string | null
          start_date: string
          start_time: string | null
        }
        Insert: {
          block_type: string
          clinic_id: string
          created_at?: string
          created_by?: string | null
          end_date: string
          end_time?: string | null
          id?: string
          is_all_day?: boolean | null
          professional_id: string
          reason?: string | null
          start_date: string
          start_time?: string | null
        }
        Update: {
          block_type?: string
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          end_date?: string
          end_time?: string | null
          id?: string
          is_all_day?: boolean | null
          professional_id?: string
          reason?: string | null
          start_date?: string
          start_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schedule_blocks_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_blocks_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          created_at: string
          features: Json
          id: string
          is_active: boolean
          max_patients: number | null
          max_users: number | null
          name: string
          price_monthly: number
          slug: string
        }
        Insert: {
          created_at?: string
          features?: Json
          id?: string
          is_active?: boolean
          max_patients?: number | null
          max_users?: number | null
          name: string
          price_monthly: number
          slug: string
        }
        Update: {
          created_at?: string
          features?: Json
          id?: string
          is_active?: boolean
          max_patients?: number | null
          max_users?: number | null
          name?: string
          price_monthly?: number
          slug?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          asaas_customer_id: string | null
          asaas_subscription_id: string | null
          canceled_at: string | null
          clinic_id: string
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          plan_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          asaas_customer_id?: string | null
          asaas_subscription_id?: string | null
          canceled_at?: string | null
          clinic_id: string
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          asaas_customer_id?: string | null
          asaas_subscription_id?: string | null
          canceled_at?: string | null
          clinic_id?: string
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: true
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          clinic_id: string
          cnpj: string | null
          contact_person: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          clinic_id: string
          cnpj?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          clinic_id?: string
          cnpj?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      tooth_conditions: {
        Row: {
          color: string | null
          condition: string
          created_at: string
          created_by: string | null
          face: string | null
          id: string
          material: string | null
          notes: string | null
          odontogram_id: string
          tooth_number: string
          updated_at: string
        }
        Insert: {
          color?: string | null
          condition: string
          created_at?: string
          created_by?: string | null
          face?: string | null
          id?: string
          material?: string | null
          notes?: string | null
          odontogram_id: string
          tooth_number: string
          updated_at?: string
        }
        Update: {
          color?: string | null
          condition?: string
          created_at?: string
          created_by?: string | null
          face?: string | null
          id?: string
          material?: string | null
          notes?: string | null
          odontogram_id?: string
          tooth_number?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tooth_conditions_odontogram_id_fkey"
            columns: ["odontogram_id"]
            isOneToOne: false
            referencedRelation: "odontograms"
            referencedColumns: ["id"]
          },
        ]
      }
      treatment_plan_procedures: {
        Row: {
          completed_at: string | null
          completed_by: string | null
          created_at: string
          id: string
          notes: string | null
          phase: number | null
          plan_id: string
          priority: string | null
          procedure_id: string | null
          procedure_name: string
          sort_order: number | null
          started_at: string | null
          status: string
          tooth_face: string | null
          tooth_number: string | null
          updated_at: string
          value: number | null
        }
        Insert: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          phase?: number | null
          plan_id: string
          priority?: string | null
          procedure_id?: string | null
          procedure_name: string
          sort_order?: number | null
          started_at?: string | null
          status?: string
          tooth_face?: string | null
          tooth_number?: string | null
          updated_at?: string
          value?: number | null
        }
        Update: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          phase?: number | null
          plan_id?: string
          priority?: string | null
          procedure_id?: string | null
          procedure_name?: string
          sort_order?: number | null
          started_at?: string | null
          status?: string
          tooth_face?: string | null
          tooth_number?: string | null
          updated_at?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "treatment_plan_procedures_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "treatment_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_plan_procedures_procedure_id_fkey"
            columns: ["procedure_id"]
            isOneToOne: false
            referencedRelation: "dental_procedures_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      treatment_plans: {
        Row: {
          approved_at: string | null
          approved_by_patient: boolean | null
          clinic_id: string
          completed_at: string | null
          created_at: string
          description: string | null
          discount_percent: number | null
          discount_value: number | null
          final_value: number | null
          id: string
          name: string
          notes: string | null
          odontogram_id: string | null
          patient_id: string
          professional_id: string | null
          started_at: string | null
          status: string
          total_value: number | null
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by_patient?: boolean | null
          clinic_id: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          discount_percent?: number | null
          discount_value?: number | null
          final_value?: number | null
          id?: string
          name?: string
          notes?: string | null
          odontogram_id?: string | null
          patient_id: string
          professional_id?: string | null
          started_at?: string | null
          status?: string
          total_value?: number | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by_patient?: boolean | null
          clinic_id?: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          discount_percent?: number | null
          discount_value?: number | null
          final_value?: number | null
          id?: string
          name?: string
          notes?: string | null
          odontogram_id?: string | null
          patient_id?: string
          professional_id?: string | null
          started_at?: string | null
          status?: string
          total_value?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "treatment_plans_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_plans_odontogram_id_fkey"
            columns: ["odontogram_id"]
            isOneToOne: false
            referencedRelation: "odontograms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_plans_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      user_clinic_assignments: {
        Row: {
          clinic_id: string | null
          corporate_group_id: string | null
          created_at: string
          id: string
          is_primary: boolean
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          clinic_id?: string | null
          corporate_group_id?: string | null
          created_at?: string
          id?: string
          is_primary?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          clinic_id?: string | null
          corporate_group_id?: string | null
          created_at?: string
          id?: string
          is_primary?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_clinic_assignments_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_clinic_assignments_corporate_group_id_fkey"
            columns: ["corporate_group_id"]
            isOneToOne: false
            referencedRelation: "corporate_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_instances: {
        Row: {
          api_token: string
          api_url: string
          clinic_id: string
          created_at: string
          id: string
          instance_name: string
          phone_number: string | null
          qr_code: string | null
          session_key: string
          status: string
          updated_at: string
          webhook_url: string | null
        }
        Insert: {
          api_token: string
          api_url: string
          clinic_id: string
          created_at?: string
          id?: string
          instance_name: string
          phone_number?: string | null
          qr_code?: string | null
          session_key: string
          status?: string
          updated_at?: string
          webhook_url?: string | null
        }
        Update: {
          api_token?: string
          api_url?: string
          clinic_id?: string
          created_at?: string
          id?: string
          instance_name?: string
          phone_number?: string | null
          qr_code?: string | null
          session_key?: string
          status?: string
          updated_at?: string
          webhook_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_instances_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: true
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_pipeline_with_default_stages: {
        Args: {
          p_clinic_id: string
          p_color?: string
          p_description?: string
          p_name: string
        }
        Returns: string
      }
      get_lead_metrics: {
        Args: { p_clinic_id: string; p_pipeline_id?: string }
        Returns: {
          avg_days_to_convert: number
          conversion_rate: number
          converted: number
          potential_value: number
          total: number
        }[]
      }
      get_leads_last_messages: {
        Args: { p_clinic_id: string }
        Returns: {
          last_message_content: string
          last_message_direction: string
          lead_id: string
        }[]
      }
      get_report_data: { Args: { p_clinic_id: string }; Returns: Json }
      get_stage_counts: {
        Args: { p_clinic_id: string; p_pipeline_id?: string }
        Returns: {
          lead_count: number
          stage: string
        }[]
      }
      get_user_clinic_id: { Args: { _user_id: string }; Returns: string }
      get_user_clinic_ids: { Args: { _user_id: string }; Returns: string[] }
      get_user_corporate_group_id: {
        Args: { _user_id: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_corporate_user: { Args: { _user_id: string }; Returns: boolean }
      mark_messages_as_read: { Args: { p_lead_id: string }; Returns: undefined }
      rename_pipeline_stage: {
        Args: { p_new_color?: string; p_new_name: string; p_stage_id: string }
        Returns: undefined
      }
      search_leads_with_messages: {
        Args: { p_clinic_id: string; p_search: string }
        Returns: {
          lead_id: string
          matched_snippet: string
        }[]
      }
      seed_default_categories: {
        Args: { p_clinic_id: string }
        Returns: undefined
      }
      seed_dental_procedures: {
        Args: { p_clinic_id: string }
        Returns: undefined
      }
      set_active_clinic: { Args: { _clinic_id: string }; Returns: undefined }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
    }
    Enums: {
      app_role:
        | "gestao"
        | "medico"
        | "estoque"
        | "usuario"
        | "admin_corporativo"
        | "diretor"
        | "gestor_unidade"
        | "recepcao"
        | "financeiro"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: [
        "gestao",
        "medico",
        "estoque",
        "usuario",
        "admin_corporativo",
        "diretor",
        "gestor_unidade",
        "recepcao",
        "financeiro",
      ],
    },
  },
} as const
