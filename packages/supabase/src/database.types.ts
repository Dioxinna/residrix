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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      announcements: {
        Row: {
          author_id: string | null
          body: string
          community_id: string
          created_at: string
          id: string
          severity: string
          title: string
          updated_at: string
        }
        Insert: {
          author_id: string | null
          body: string
          community_id: string
          created_at?: string
          id?: string
          severity?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          community_id?: string
          created_at?: string
          id?: string
          severity?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      communities: {
        Row: {
          address: string
          city: string
          created_at: string | null
          firm_id: string
          id: string
          join_code: string
          name: string
          postal_code: string
          president_id: string | null
          units_count: number
        }
        Insert: {
          address: string
          city: string
          created_at?: string | null
          firm_id: string
          id?: string
          join_code?: string
          name: string
          postal_code: string
          president_id?: string | null
          units_count?: number
        }
        Update: {
          address?: string
          city?: string
          created_at?: string | null
          firm_id?: string
          id?: string
          join_code?: string
          name?: string
          postal_code?: string
          president_id?: string | null
          units_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "communities_firm_id_fkey"
            columns: ["firm_id"]
            isOneToOne: false
            referencedRelation: "firms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communities_president_id_fkey"
            columns: ["president_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          category: string
          community_id: string
          created_at: string | null
          description: string | null
          file_size: number
          file_url: string
          id: string
          is_public: boolean
          mime_type: string
          name: string
          uploaded_by: string | null
        }
        Insert: {
          category?: string
          community_id: string
          created_at?: string | null
          description?: string | null
          file_size: number
          file_url: string
          id?: string
          is_public?: boolean
          mime_type: string
          name: string
          uploaded_by: string | null
        }
        Update: {
          category?: string
          community_id?: string
          created_at?: string | null
          description?: string | null
          file_size?: number
          file_url?: string
          id?: string
          is_public?: boolean
          mime_type?: string
          name?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount_cents: number
          category: string
          community_id: string
          created_at: string | null
          created_by: string | null
          description: string
          expense_date: string
          firm_id: string
          id: string
          notes: string | null
          paid_at: string | null
          updated_at: string | null
          vendor_name: string | null
        }
        Insert: {
          amount_cents: number
          category: string
          community_id: string
          created_at?: string | null
          created_by?: string | null
          description: string
          expense_date: string
          firm_id: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          updated_at?: string | null
          vendor_name?: string | null
        }
        Update: {
          amount_cents?: number
          category?: string
          community_id?: string
          created_at?: string | null
          created_by?: string | null
          description?: string
          expense_date?: string
          firm_id?: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          updated_at?: string | null
          vendor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_firm_id_fkey"
            columns: ["firm_id"]
            isOneToOne: false
            referencedRelation: "firms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      firms: {
        Row: {
          ai_assistant_enabled: boolean
          auto_dispatch_critical: boolean
          created_at: string | null
          current_period_end: string | null
          email: string
          id: string
          name: string
          phone: string | null
          plan: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_quantity: number | null
          subscription_status: string | null
        }
        Insert: {
          ai_assistant_enabled?: boolean
          auto_dispatch_critical?: boolean
          created_at?: string | null
          current_period_end?: string | null
          email: string
          id?: string
          name: string
          phone?: string | null
          plan?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_quantity?: number | null
          subscription_status?: string | null
        }
        Update: {
          ai_assistant_enabled?: boolean
          auto_dispatch_critical?: boolean
          created_at?: string | null
          current_period_end?: string | null
          email?: string
          id?: string
          name?: string
          phone?: string | null
          plan?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_quantity?: number | null
          subscription_status?: string | null
        }
        Relationships: []
      }
      incidence_messages: {
        Row: {
          content: string
          created_at: string | null
          external_contact_id: string | null
          id: string
          incidence_id: string
          is_internal: boolean
          sender_id: string | null
        }
        Insert: {
          content: string
          created_at?: string | null
          external_contact_id?: string | null
          id?: string
          incidence_id: string
          is_internal?: boolean
          sender_id: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          external_contact_id?: string | null
          id?: string
          incidence_id?: string
          is_internal?: boolean
          sender_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "incidence_messages_external_contact_id_fkey"
            columns: ["external_contact_id"]
            isOneToOne: false
            referencedRelation: "contact_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidence_messages_incidence_id_fkey"
            columns: ["incidence_id"]
            isOneToOne: false
            referencedRelation: "incidences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidence_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      incidence_dispatches: {
        Row: {
          body: string
          channel: string
          firm_id: string
          id: string
          incidence_id: string
          provider_email: string | null
          provider_id: string | null
          provider_name: string
          provider_type: string
          sent_at: string
          sent_by: string | null
          subject: string
          trigger: string
        }
        Insert: {
          body: string
          channel: string
          firm_id: string
          id?: string
          incidence_id: string
          provider_email?: string | null
          provider_id?: string | null
          provider_name: string
          provider_type: string
          sent_at?: string
          sent_by?: string | null
          subject: string
          trigger: string
        }
        Update: {
          body?: string
          channel?: string
          firm_id?: string
          id?: string
          incidence_id?: string
          provider_email?: string | null
          provider_id?: string | null
          provider_name?: string
          provider_type?: string
          sent_at?: string
          sent_by?: string | null
          subject?: string
          trigger?: string
        }
        Relationships: [
          {
            foreignKeyName: "incidence_dispatches_incidence_id_fkey"
            columns: ["incidence_id"]
            isOneToOne: false
            referencedRelation: "incidences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidence_dispatches_firm_id_fkey"
            columns: ["firm_id"]
            isOneToOne: false
            referencedRelation: "firms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidence_dispatches_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidence_dispatches_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage: {
        Row: {
          created_at: string
          firm_id: string | null
          id: string
          kind: string
          model: string | null
          ok: boolean
          provider: string
        }
        Insert: {
          created_at?: string
          firm_id?: string | null
          id?: string
          kind: string
          model?: string | null
          ok?: boolean
          provider: string
        }
        Update: {
          created_at?: string
          firm_id?: string | null
          id?: string
          kind?: string
          model?: string | null
          ok?: boolean
          provider?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_firm_id_fkey"
            columns: ["firm_id"]
            isOneToOne: false
            referencedRelation: "firms"
            referencedColumns: ["id"]
          },
        ]
      }
      owners: {
        Row: {
          created_at: string
          email: string | null
          firm_id: string
          full_name: string
          id: string
          notes: string | null
          phone: string | null
          profile_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          firm_id: string
          full_name: string
          id?: string
          notes?: string | null
          phone?: string | null
          profile_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          firm_id?: string
          full_name?: string
          id?: string
          notes?: string | null
          phone?: string | null
          profile_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "owners_firm_id_fkey"
            columns: ["firm_id"]
            isOneToOne: false
            referencedRelation: "firms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owners_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      properties: {
        Row: {
          address: string | null
          city: string | null
          community_id: string | null
          created_at: string
          firm_id: string
          id: string
          join_code: string
          kind: string
          owner_id: string | null
          postal_code: string | null
          unit_number: string
        }
        Insert: {
          address?: string | null
          city?: string | null
          community_id?: string | null
          created_at?: string
          firm_id: string
          id?: string
          join_code?: string
          kind?: string
          owner_id?: string | null
          postal_code?: string | null
          unit_number: string
        }
        Update: {
          address?: string | null
          city?: string | null
          community_id?: string | null
          created_at?: string
          firm_id?: string
          id?: string
          join_code?: string
          kind?: string
          owner_id?: string | null
          postal_code?: string | null
          unit_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "properties_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "properties_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
        ]
      }
      leases: {
        Row: {
          created_at: string
          deposit_cents: number | null
          ends_on: string | null
          firm_id: string
          id: string
          notes: string | null
          property_id: string
          rent_cents: number
          starts_on: string
          status: string
          tenant_email: string | null
          tenant_name: string
          tenant_phone: string | null
          tenant_profile_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          deposit_cents?: number | null
          ends_on?: string | null
          firm_id: string
          id?: string
          notes?: string | null
          property_id: string
          rent_cents?: number
          starts_on: string
          status?: string
          tenant_email?: string | null
          tenant_name: string
          tenant_phone?: string | null
          tenant_profile_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          deposit_cents?: number | null
          ends_on?: string | null
          firm_id?: string
          id?: string
          notes?: string | null
          property_id?: string
          rent_cents?: number
          starts_on?: string
          status?: string
          tenant_email?: string | null
          tenant_name?: string
          tenant_phone?: string | null
          tenant_profile_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leases_firm_id_fkey"
            columns: ["firm_id"]
            isOneToOne: false
            referencedRelation: "firms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leases_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leases_tenant_profile_id_fkey"
            columns: ["tenant_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      incidence_reporters: {
        Row: {
          contact_channel_id: string
          created_at: string
          incidence_id: string
        }
        Insert: {
          contact_channel_id: string
          created_at?: string
          incidence_id: string
        }
        Update: {
          contact_channel_id?: string
          created_at?: string
          incidence_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "incidence_reporters_contact_channel_id_fkey"
            columns: ["contact_channel_id"]
            isOneToOne: false
            referencedRelation: "contact_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidence_reporters_incidence_id_fkey"
            columns: ["incidence_id"]
            isOneToOne: false
            referencedRelation: "incidences"
            referencedColumns: ["id"]
          },
        ]
      }
      incidences: {
        Row: {
          admin_notes: string | null
          ai_group_key: string | null
          ai_response: string | null
          ai_response_accepted_at: string | null
          ai_suggested_provider: string | null
          ai_summary: string | null
          category: string
          community_id: string | null
          firm_id: string
          created_at: string | null
          description: string
          id: string
          photo_url: string | null
          photo_urls: string[]
          source: string
          external_contact_id: string | null
          reference: number
          external_photo_paths: string[]
          scope: string
          property_id: string | null
          lease_id: string | null
          reported_by: string | null
          resolved_at: string | null
          status: string
          title: string
          updated_at: string | null
          urgency: string
        }
        Insert: {
          admin_notes?: string | null
          ai_group_key?: string | null
          ai_response?: string | null
          ai_response_accepted_at?: string | null
          ai_suggested_provider?: string | null
          ai_summary?: string | null
          category: string
          community_id?: string | null
          firm_id?: string
          created_at?: string | null
          description: string
          id?: string
          photo_url?: string | null
          photo_urls?: string[]
          source?: string
          external_contact_id?: string | null
          reference?: number
          external_photo_paths?: string[]
          scope?: string
          property_id?: string | null
          lease_id?: string | null
          reported_by: string | null
          resolved_at?: string | null
          status?: string
          title: string
          updated_at?: string | null
          urgency?: string
        }
        Update: {
          admin_notes?: string | null
          ai_group_key?: string | null
          ai_response?: string | null
          ai_response_accepted_at?: string | null
          ai_suggested_provider?: string | null
          ai_summary?: string | null
          category?: string
          community_id?: string | null
          firm_id?: string
          created_at?: string | null
          description?: string
          id?: string
          photo_url?: string | null
          photo_urls?: string[]
          source?: string
          external_contact_id?: string | null
          reference?: number
          external_photo_paths?: string[]
          scope?: string
          property_id?: string | null
          lease_id?: string | null
          reported_by?: string | null
          resolved_at?: string | null
          status?: string
          title?: string
          updated_at?: string | null
          urgency?: string
        }
        Relationships: [
          {
            foreignKeyName: "incidences_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidences_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          code: string
          community_id: string
          created_at: string | null
          email: string | null
          expires_at: string | null
          id: string
          role: string
          unit_number: string
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          code?: string
          community_id: string
          created_at?: string | null
          email?: string | null
          expires_at?: string | null
          id?: string
          role?: string
          unit_number: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code?: string
          community_id?: string
          created_at?: string | null
          email?: string | null
          expires_at?: string | null
          id?: string
          role?: string
          unit_number?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invitations_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_used_by_fkey"
            columns: ["used_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meetings: {
        Row: {
          audio_duration_seconds: number | null
          audio_path: string
          audio_size_bytes: number
          community_id: string
          created_at: string | null
          created_by: string | null
          error_message: string | null
          firm_id: string
          id: string
          meeting_date: string
          status: string
          summary: string | null
          title: string
          transcript: string | null
          updated_at: string | null
        }
        Insert: {
          audio_duration_seconds?: number | null
          audio_path: string
          audio_size_bytes: number
          community_id: string
          created_at?: string | null
          created_by?: string | null
          error_message?: string | null
          firm_id: string
          id?: string
          meeting_date: string
          status?: string
          summary?: string | null
          title: string
          transcript?: string | null
          updated_at?: string | null
        }
        Update: {
          audio_duration_seconds?: number | null
          audio_path?: string
          audio_size_bytes?: number
          community_id?: string
          created_at?: string | null
          created_by?: string | null
          error_message?: string | null
          firm_id?: string
          id?: string
          meeting_date?: string
          status?: string
          summary?: string | null
          title?: string
          transcript?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meetings_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_firm_id_fkey"
            columns: ["firm_id"]
            isOneToOne: false
            referencedRelation: "firms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      device_tokens: {
        Row: {
          created_at: string
          id: string
          last_seen_at: string
          platform: string
          token: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_seen_at?: string
          platform: string
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_seen_at?: string
          platform?: string
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          email_invite_code: boolean
          email_new_announcement: boolean
          email_new_incidence: boolean
          email_new_message: boolean
          email_status_change: boolean
          push_new_announcement: boolean
          push_new_incidence: boolean
          push_new_message: boolean
          push_status_change: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          email_invite_code?: boolean
          email_new_announcement?: boolean
          email_new_incidence?: boolean
          email_new_message?: boolean
          email_status_change?: boolean
          push_new_announcement?: boolean
          push_new_incidence?: boolean
          push_new_message?: boolean
          push_status_change?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          email_invite_code?: boolean
          email_new_announcement?: boolean
          email_new_incidence?: boolean
          email_new_message?: boolean
          email_status_change?: boolean
          push_new_announcement?: boolean
          push_new_incidence?: boolean
          push_new_message?: boolean
          push_status_change?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      contact_channels: {
        Row: {
          community_id: string | null
          property_id: string | null
          created_at: string
          created_by: string | null
          display_name: string | null
          firm_id: string
          id: string
          identifier: string
          kind: string
          profile_id: string | null
        }
        Insert: {
          community_id?: string | null
          property_id?: string | null
          created_at?: string
          created_by?: string | null
          display_name?: string | null
          firm_id: string
          id?: string
          identifier: string
          kind: string
          profile_id?: string | null
        }
        Update: {
          community_id?: string | null
          property_id?: string | null
          created_at?: string
          created_by?: string | null
          display_name?: string | null
          firm_id?: string
          id?: string
          identifier?: string
          kind?: string
          profile_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contact_channels_firm_id_fkey"
            columns: ["firm_id"]
            isOneToOne: false
            referencedRelation: "firms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_channels_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      intake_messages: {
        Row: {
          body: string | null
          contact_channel_id: string | null
          is_incidence: boolean | null
          triage_reason: string | null
          media_paths: string[]
          awaiting_for: string | null
          awaiting_kind: string | null
          error: string | null
          external_id: string
          from_identifier: string
          id: string
          incidence_id: string | null
          raw: Json
          received_at: string
          source: string
          status: string
          to_identifier: string | null
        }
        Insert: {
          body?: string | null
          contact_channel_id?: string | null
          is_incidence?: boolean | null
          triage_reason?: string | null
          media_paths?: string[]
          awaiting_for?: string | null
          awaiting_kind?: string | null
          error?: string | null
          external_id: string
          from_identifier: string
          id?: string
          incidence_id?: string | null
          raw: Json
          received_at?: string
          source: string
          status?: string
          to_identifier?: string | null
        }
        Update: {
          body?: string | null
          contact_channel_id?: string | null
          is_incidence?: boolean | null
          triage_reason?: string | null
          media_paths?: string[]
          awaiting_for?: string | null
          awaiting_kind?: string | null
          error?: string | null
          external_id?: string
          from_identifier?: string
          id?: string
          incidence_id?: string | null
          raw?: Json
          received_at?: string
          source?: string
          status?: string
          to_identifier?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intake_messages_contact_channel_id_fkey"
            columns: ["contact_channel_id"]
            isOneToOne: false
            referencedRelation: "contact_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_messages_incidence_id_fkey"
            columns: ["incidence_id"]
            isOneToOne: false
            referencedRelation: "incidences"
            referencedColumns: ["id"]
          },
        ]
      }
      providers: {
        Row: {
          contact_name: string | null
          created_at: string | null
          email: string | null
          firm_id: string
          id: string
          is_default: boolean
          name: string
          notes: string | null
          phone: string | null
          provider_type: string
          updated_at: string | null
        }
        Insert: {
          contact_name?: string | null
          created_at?: string | null
          email?: string | null
          firm_id: string
          id?: string
          is_default?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          provider_type: string
          updated_at?: string | null
        }
        Update: {
          contact_name?: string | null
          created_at?: string | null
          email?: string | null
          firm_id?: string
          id?: string
          is_default?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          provider_type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "providers_firm_id_fkey"
            columns: ["firm_id"]
            isOneToOne: false
            referencedRelation: "firms"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          community_id: string | null
          created_at: string | null
          firm_id: string | null
          full_name: string
          id: string
          phone: string | null
          role: string
          unit_number: string | null
        }
        Insert: {
          community_id?: string | null
          created_at?: string | null
          firm_id?: string | null
          full_name: string
          id: string
          phone?: string | null
          role: string
          unit_number?: string | null
        }
        Update: {
          community_id?: string | null
          created_at?: string | null
          firm_id?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          role?: string
          unit_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_firm_id_fkey"
            columns: ["firm_id"]
            isOneToOne: false
            referencedRelation: "firms"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_sends: {
        Row: {
          announcement_id: string | null
          community_id: string | null
          created_at: string
          error_code: number | null
          error_detail: string | null
          firm_id: string
          id: string
          incidence_id: string | null
          kind: string
          status: string
          template: string
          to_identifier: string
          updated_at: string
          wamid: string | null
        }
        Insert: {
          announcement_id?: string | null
          community_id?: string | null
          created_at?: string
          error_code?: number | null
          error_detail?: string | null
          firm_id: string
          id?: string
          incidence_id?: string | null
          kind: string
          status?: string
          template: string
          to_identifier: string
          updated_at?: string
          wamid?: string | null
        }
        Update: {
          announcement_id?: string | null
          community_id?: string | null
          created_at?: string
          error_code?: number | null
          error_detail?: string | null
          firm_id?: string
          id?: string
          incidence_id?: string | null
          kind?: string
          status?: string
          template?: string
          to_identifier?: string
          updated_at?: string
          wamid?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_sends_firm_id_fkey"
            columns: ["firm_id"]
            isOneToOne: false
            referencedRelation: "firms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_sends_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_sends_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_sends_incidence_id_fkey"
            columns: ["incidence_id"]
            isOneToOne: false
            referencedRelation: "incidences"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      set_default_provider: {
        Args: { p_provider_id: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
  public: {
    Enums: {},
  },
} as const
