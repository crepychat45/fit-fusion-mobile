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
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          target: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target?: string | null
        }
        Relationships: []
      }
      admin_notifications: {
        Row: {
          active: boolean
          audience: string
          body: string
          created_at: string
          created_by: string | null
          icon: string | null
          id: string
          link: string | null
          sent_at: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          audience?: string
          body: string
          created_at?: string
          created_by?: string | null
          icon?: string | null
          id?: string
          link?: string | null
          sent_at?: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          audience?: string
          body?: string
          created_at?: string
          created_by?: string | null
          icon?: string | null
          id?: string
          link?: string | null
          sent_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_passkey_challenges: {
        Row: {
          challenge: string
          expires_at: string
          kind: string
          origin: string
          rp_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          challenge: string
          expires_at: string
          kind: string
          origin: string
          rp_id: string
          user_id: string
        }
        Update: {
          challenge?: string
          expires_at?: string
          kind?: string
          origin?: string
          rp_id?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_passkeys: {
        Row: {
          counter: number
          created_at: string
          credential_id: string
          id: string
          label: string
          last_used_at: string | null
          public_key: string
          rp_id: string
          secret_version: string
          transports: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          counter?: number
          created_at?: string
          credential_id: string
          id?: string
          label: string
          last_used_at?: string | null
          public_key: string
          rp_id: string
          secret_version: string
          transports?: string[]
          user_id: string
        }
        Update: {
          counter?: number
          created_at?: string
          credential_id?: string
          id?: string
          label?: string
          last_used_at?: string | null
          public_key?: string
          rp_id?: string
          secret_version?: string
          transports?: string[]
          user_id?: string
        }
        Relationships: []
      }
      admin_unlock_attempts: {
        Row: {
          attempts: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          attempts: number
          key: string
          window_start?: string
        }
        Update: {
          attempts?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      admin_unlocks: {
        Row: {
          created_at: string
          expires_at: string
          secret_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          secret_version: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          secret_version?: string
          user_id?: string
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          created_at: string
          event_data: Json | null
          event_name: string
          id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_data?: Json | null
          event_name: string
          id?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_data?: Json | null
          event_name?: string
          id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      app_releases: {
        Row: {
          changelog: NonNullable<Json>
          channel: string
          created_at: string
          created_by: string | null
          download_url: string | null
          id: string
          is_active: boolean
          mandatory: boolean
          min_version: string | null
          published: boolean
          title: string
          updated_at: string
          version: string
        }
        ComputedFields: never
        Insert: {
          changelog?: NonNullable<Json>
          channel?: string
          created_at?: string
          created_by?: string | null
          download_url?: string | null
          id?: string
          is_active?: boolean
          mandatory?: boolean
          min_version?: string | null
          published?: boolean
          title?: string
          updated_at?: string
          version: string
        }
        Update: {
          changelog?: NonNullable<Json>
          channel?: string
          created_at?: string
          created_by?: string | null
          download_url?: string | null
          id?: string
          is_active?: boolean
          mandatory?: boolean
          min_version?: string | null
          published?: boolean
          title?: string
          updated_at?: string
          version?: string
        }
        Relationships: []
      }
      billing_events: {
        Row: {
          created_at: string
          environment: string
          event_at: string
          event_id: string
          id: string
          processing_status: string
          provider: string
          subscription_reference: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          environment: string
          event_at: string
          event_id: string
          id?: string
          processing_status?: string
          provider: string
          subscription_reference: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          environment?: string
          event_at?: string
          event_id?: string
          id?: string
          processing_status?: string
          provider?: string
          subscription_reference?: string
          user_id?: string | null
        }
        Relationships: []
      }
      body_records: {
        Row: {
          arms_cm: number | null
          chest_cm: number | null
          created_at: string
          id: string
          legacy_key: string | null
          recorded_on: string
          thighs_cm: number | null
          user_id: string
          waist_cm: number | null
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          arms_cm?: number | null
          chest_cm?: number | null
          created_at?: string
          id?: string
          legacy_key?: string | null
          recorded_on: string
          thighs_cm?: number | null
          user_id: string
          waist_cm?: number | null
          weight_kg?: number | null
        }
        Update: {
          arms_cm?: number | null
          chest_cm?: number | null
          created_at?: string
          id?: string
          legacy_key?: string | null
          recorded_on?: string
          thighs_cm?: number | null
          user_id?: string
          waist_cm?: number | null
          weight_kg?: number | null
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          attachments: NonNullable<Json>
          client_message_id: string | null
          content: string
          created_at: string
          encrypted_payload: Json | null
          id: string
          is_read: boolean
          metadata: NonNullable<Json>
          reactions: NonNullable<Json>
          recipient_id: string | null
          sender_id: string | null
          sender_role: string
          thread_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          client_message_id?: string | null
          content?: string
          created_at?: string
          encrypted_payload?: Json | null
          id?: string
          is_read?: boolean
          metadata?: NonNullable<Json>
          reactions?: NonNullable<Json>
          recipient_id?: string | null
          sender_id?: string | null
          sender_role?: string
          thread_id: string
          updated_at?: string
        }
        Update: {
          attachments?: NonNullable<Json>
          client_message_id?: string | null
          content?: string
          created_at?: string
          encrypted_payload?: Json | null
          id?: string
          is_read?: boolean
          metadata?: NonNullable<Json>
          reactions?: NonNullable<Json>
          recipient_id?: string | null
          sender_id?: string | null
          sender_role?: string
          thread_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_threads: {
        Row: {
          created_at: string
          encryption_enabled: boolean
          id: string
          is_archived: boolean
          is_muted: boolean
          is_pinned: boolean
          last_message_at: string
          last_message_preview: string | null
          owner_id: string
          participant_ids: string[]
          participant_snapshot: NonNullable<Json>
          thread_type: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          encryption_enabled?: boolean
          id?: string
          is_archived?: boolean
          is_muted?: boolean
          is_pinned?: boolean
          last_message_at?: string
          last_message_preview?: string | null
          owner_id?: string
          participant_ids?: string[]
          participant_snapshot?: NonNullable<Json>
          thread_type?: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          encryption_enabled?: boolean
          id?: string
          is_archived?: boolean
          is_muted?: boolean
          is_pinned?: boolean
          last_message_at?: string
          last_message_preview?: string | null
          owner_id?: string
          participant_ids?: string[]
          participant_snapshot?: NonNullable<Json>
          thread_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      chat_user_directory: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          last_seen: string
          status: string
          updated_at: string
          user_id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          last_seen?: string
          status?: string
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          last_seen?: string
          status?: string
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      exercises: {
        Row: {
          category: string | null
          description: string | null
          difficulty: string | null
          equipment: string[] | null
          id: string
          image_url: string | null
          instructions: string[] | null
          muscle_groups: string[] | null
          name: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          description?: string | null
          difficulty?: string | null
          equipment?: string[] | null
          id?: string
          image_url?: string | null
          instructions?: string[] | null
          muscle_groups?: string[] | null
          name: string
          video_url?: string | null
        }
        Update: {
          category?: string | null
          description?: string | null
          difficulty?: string | null
          equipment?: string[] | null
          id?: string
          image_url?: string | null
          instructions?: string[] | null
          muscle_groups?: string[] | null
          name?: string
          video_url?: string | null
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          allowed_roles: string[]
          created_at: string
          description: string | null
          is_enabled: boolean
          key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowed_roles?: string[]
          created_at?: string
          description?: string | null
          is_enabled?: boolean
          key: string
          updated_at?: string
        }
        Update: {
          allowed_roles?: string[]
          created_at?: string
          description?: string | null
          is_enabled?: boolean
          key?: string
          updated_at?: string
        }
        Relationships: []
      }
      feature_switches: {
        Row: {
          allowed_tiers: string[]
          created_at: string
          description: string | null
          feature_id: string
          is_enabled: boolean
          min_app_version: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowed_tiers?: string[]
          created_at?: string
          description?: string | null
          feature_id: string
          is_enabled?: boolean
          min_app_version?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          allowed_tiers?: string[]
          created_at?: string
          description?: string | null
          feature_id?: string
          is_enabled?: boolean
          min_app_version?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      global_announcements: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          message: string
          title: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          message: string
          title: string
          type?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          message?: string
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      nutrition_logs: {
        Row: {
          calories: number
          carbs: number | null
          consumed_on: string
          created_at: string
          fat: number | null
          food: string
          id: string
          legacy_key: string | null
          meal: string
          protein: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calories: number
          carbs?: number | null
          consumed_on: string
          created_at?: string
          fat?: number | null
          food: string
          id?: string
          legacy_key?: string | null
          meal: string
          protein?: number | null
          user_id: string
        }
        Update: {
          calories?: number
          carbs?: number | null
          consumed_on?: string
          created_at?: string
          fat?: number | null
          food?: string
          id?: string
          legacy_key?: string | null
          meal?: string
          protein?: number | null
          user_id?: string
        }
        Relationships: []
      }
      post_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          content: string
          created_at: string
          id: string
          image_url: string | null
          likes_count: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          image_url?: string | null
          likes_count?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          likes_count?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          age: number | null
          avatar_url: string | null
          beta_opt_in: boolean
          bio: string | null
          body_measurements: Json | null
          created_at: string
          fitness_goals: string[] | null
          fitness_level: string | null
          height_cm: number | null
          id: number
          is_disabled: boolean
          name: string | null
          updated_at: string
          user_id: string
          username: string | null
          website: string | null
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          avatar_url?: string | null
          beta_opt_in?: boolean
          bio?: string | null
          body_measurements?: Json | null
          created_at?: string
          fitness_goals?: string[] | null
          fitness_level?: string | null
          height_cm?: number | null
          id?: never
          is_disabled?: boolean
          name?: string | null
          updated_at?: string
          user_id: string
          username?: string | null
          website?: string | null
          weight_kg?: number | null
        }
        Update: {
          age?: number | null
          avatar_url?: string | null
          beta_opt_in?: boolean
          bio?: string | null
          body_measurements?: Json | null
          created_at?: string
          fitness_goals?: string[] | null
          fitness_level?: string | null
          height_cm?: number | null
          id?: never
          is_disabled?: boolean
          name?: string | null
          updated_at?: string
          user_id?: string
          username?: string | null
          website?: string | null
          weight_kg?: number | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth_key: string | null
          created_at: string
          endpoint: string
          id: string
          p256dh: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth_key?: string | null
          created_at?: string
          endpoint: string
          id?: string
          p256dh?: string | null
          user_id: string
        }
        Update: {
          auth_key?: string | null
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string | null
          user_id?: string
        }
        Relationships: []
      }
      security_events: {
        Row: {
          created_at: string
          device: string
          id: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device?: string
          id?: string
          kind: string
          user_id: string
        }
        Update: {
          created_at?: string
          device?: string
          id?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      site_content: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          key: string
          last_updated_by: string | null
          section: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          key: string
          last_updated_by?: string | null
          section?: string
          updated_at?: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          key?: string
          last_updated_by?: string | null
          section?: string
          updated_at?: string
        }
        Relationships: []
      }
      strength_logs: {
        Row: {
          created_at: string
          exercise: string
          id: string
          performed_on: string
          reps: number
          user_id: string
          weight_kg: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exercise: string
          id?: string
          performed_on: string
          reps: number
          user_id: string
          weight_kg: number
        }
        Update: {
          created_at?: string
          exercise?: string
          id?: string
          performed_on?: string
          reps?: number
          user_id?: string
          weight_kg?: number
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          accessibility_settings: NonNullable<Json>
          account_settings: NonNullable<Json>
          appearance_settings: NonNullable<Json>
          chat_settings: NonNullable<Json>
          created_at: string
          developer_settings: NonNullable<Json>
          display_settings: NonNullable<Json>
          local_kv: NonNullable<Json>
          notification_settings: NonNullable<Json>
          privacy_settings: NonNullable<Json>
          security_settings: NonNullable<Json>
          sound_settings: NonNullable<Json>
          update_settings: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accessibility_settings?: NonNullable<Json>
          account_settings?: NonNullable<Json>
          appearance_settings?: NonNullable<Json>
          chat_settings?: NonNullable<Json>
          created_at?: string
          developer_settings?: NonNullable<Json>
          display_settings?: NonNullable<Json>
          local_kv?: NonNullable<Json>
          notification_settings?: NonNullable<Json>
          privacy_settings?: NonNullable<Json>
          security_settings?: NonNullable<Json>
          sound_settings?: NonNullable<Json>
          update_settings?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          accessibility_settings?: NonNullable<Json>
          account_settings?: NonNullable<Json>
          appearance_settings?: NonNullable<Json>
          chat_settings?: NonNullable<Json>
          created_at?: string
          developer_settings?: NonNullable<Json>
          display_settings?: NonNullable<Json>
          local_kv?: NonNullable<Json>
          notification_settings?: NonNullable<Json>
          privacy_settings?: NonNullable<Json>
          security_settings?: NonNullable<Json>
          sound_settings?: NonNullable<Json>
          update_settings?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_subscriptions: {
        Row: {
          auto_renew: boolean
          billing_cycle: string
          cancelled_at: string | null
          created_at: string
          currency: string
          environment: string
          expires_at: string
          grace_expires_at: string | null
          id: string
          paddle_customer_id: string | null
          paddle_subscription_id: string | null
          payment_method: string | null
          plan_id: string
          plan_name: string
          price_inr: number
          provider_event_at: string | null
          started_at: string
          status: string
          transaction_id: string | null
          trial_expires_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_renew?: boolean
          billing_cycle: string
          cancelled_at?: string | null
          created_at?: string
          currency?: string
          environment?: string
          expires_at: string
          grace_expires_at?: string | null
          id?: string
          paddle_customer_id?: string | null
          paddle_subscription_id?: string | null
          payment_method?: string | null
          plan_id: string
          plan_name: string
          price_inr: number
          provider_event_at?: string | null
          started_at?: string
          status?: string
          transaction_id?: string | null
          trial_expires_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_renew?: boolean
          billing_cycle?: string
          cancelled_at?: string | null
          created_at?: string
          currency?: string
          environment?: string
          expires_at?: string
          grace_expires_at?: string | null
          id?: string
          paddle_customer_id?: string | null
          paddle_subscription_id?: string | null
          payment_method?: string | null
          plan_id?: string
          plan_name?: string
          price_inr?: number
          provider_event_at?: string | null
          started_at?: string
          status?: string
          transaction_id?: string | null
          trial_expires_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workout_plans: {
        Row: {
          created_at: string
          days_per_week: number | null
          description: string | null
          difficulty_level: string | null
          duration_weeks: number | null
          id: string
          is_public: boolean | null
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days_per_week?: number | null
          description?: string | null
          difficulty_level?: string | null
          duration_weeks?: number | null
          id?: string
          is_public?: boolean | null
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          days_per_week?: number | null
          description?: string | null
          difficulty_level?: string | null
          duration_weeks?: number | null
          id?: string
          is_public?: boolean | null
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workout_sessions: {
        Row: {
          calories_burned: number | null
          client_session_id: string | null
          completed_at: string
          created_at: string
          duration_minutes: number | null
          id: string
          notes: string | null
          session_details: Json | null
          user_id: string
          workout_plan_id: string | null
        }
        ComputedFields: never
        Insert: {
          calories_burned?: number | null
          client_session_id?: string | null
          completed_at?: string
          created_at?: string
          duration_minutes?: number | null
          id?: string
          notes?: string | null
          session_details?: Json | null
          user_id: string
          workout_plan_id?: string | null
        }
        Update: {
          calories_burned?: number | null
          client_session_id?: string | null
          completed_at?: string
          created_at?: string
          duration_minutes?: number | null
          id?: string
          notes?: string | null
          session_details?: Json | null
          user_id?: string
          workout_plan_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workout_sessions_workout_plan_id_fkey"
            columns: ["workout_plan_id"]
            isOneToOne: false
            referencedRelation: "workout_plans"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin_or_super: { Args: { _user_id?: string }; Returns: boolean }
      is_super_admin: { Args: { _user_id?: string }; Returns: boolean }
      merge_settings_preferences: { Args: { p_patch: Json }; Returns: Json }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      reconcile_legacy_billing_event: {
        Args: {
          p_environment: string
          p_event_id: string
          p_occurred_at: string
          p_patch: Json
          p_subscription_id: string
        }
        Returns: string
      }
      search_chat_contacts: {
        Args: { _query?: string }
        Returns: {
          avatar_url: string
          display_name: string
          user_id: string
          username: string
        }[]
      }
      shares_chat_thread: { Args: { _a: string; _b: string }; Returns: boolean }
      take_admin_unlock_attempt: {
        Args: { _key: string; _limit: number; _window: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user" | "super_admin"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user", "super_admin"],
    },
  },
} as const
