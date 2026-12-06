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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      discover_embeds: {
        Row: {
          author_avatar: string
          author_id: string
          author_name: string
          author_username: string
          category: string
          created_at: string
          description: string
          id: string
          message: Json
          title: string
        }
        Insert: {
          author_avatar: string
          author_id: string
          author_name: string
          author_username: string
          category: string
          created_at?: string
          description?: string
          id?: string
          message: Json
          title: string
        }
        Update: {
          author_avatar?: string
          author_id?: string
          author_name?: string
          author_username?: string
          category?: string
          created_at?: string
          description?: string
          id?: string
          message?: Json
          title?: string
        }
        Relationships: []
      }
      discover_servers: {
        Row: {
          added_by: string
          banner: string | null
          created_at: string
          description: string
          guild_id: string
          icon: string | null
          invite_url: string | null
          members: number
          name: string
          tags: string[]
        }
        Insert: {
          added_by: string
          banner?: string | null
          created_at?: string
          description?: string
          guild_id: string
          icon?: string | null
          invite_url?: string | null
          members?: number
          name: string
          tags?: string[]
        }
        Update: {
          added_by?: string
          banner?: string | null
          created_at?: string
          description?: string
          guild_id?: string
          icon?: string | null
          invite_url?: string | null
          members?: number
          name?: string
          tags?: string[]
        }
        Relationships: []
      }
      site_onboarding: {
        Row: {
          accepted_terms_at: string
          created_at: string
          found_other: string | null
          found_via: string | null
          joined_support: boolean
          server_size: string | null
          terms_version: string
          updated_at: string
          user_id: string
          username: string | null
          uses: string[]
        }
        Insert: {
          accepted_terms_at: string
          created_at?: string
          found_other?: string | null
          found_via?: string | null
          joined_support?: boolean
          server_size?: string | null
          terms_version?: string
          updated_at?: string
          user_id: string
          username?: string | null
          uses?: string[]
        }
        Update: {
          accepted_terms_at?: string
          created_at?: string
          found_other?: string | null
          found_via?: string | null
          joined_support?: boolean
          server_size?: string | null
          terms_version?: string
          updated_at?: string
          user_id?: string
          username?: string | null
          uses?: string[]
        }
        Relationships: []
      }
      site_ratings: {
        Row: {
          avatar: string | null
          created_at: string
          name: string
          reason: string | null
          stars: number
          updated_at: string
          user_id: string
          username: string
        }
        Insert: {
          avatar?: string | null
          created_at?: string
          name?: string
          reason?: string | null
          stars: number
          updated_at?: string
          user_id: string
          username?: string
        }
        Update: {
          avatar?: string | null
          created_at?: string
          name?: string
          reason?: string | null
          stars?: number
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      site_secrets: {
        Row: {
          name: string
          updated_at: string
          value: string
        }
        Insert: {
          name: string
          updated_at?: string
          value: string
        }
        Update: {
          name?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      support_notifications: {
        Row: {
          actor_avatar: string | null
          actor_name: string
          created_at: string
          excerpt: string
          id: string
          kind: string
          read_at: string | null
          reply_id: string | null
          thread_id: string
          user_id: string
        }
        Insert: {
          actor_avatar?: string | null
          actor_name: string
          created_at?: string
          excerpt?: string
          id?: string
          kind?: string
          read_at?: string | null
          reply_id?: string | null
          thread_id: string
          user_id: string
        }
        Update: {
          actor_avatar?: string | null
          actor_name?: string
          created_at?: string
          excerpt?: string
          id?: string
          kind?: string
          read_at?: string | null
          reply_id?: string | null
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_notifications_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "support_replies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_notifications_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "support_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      support_replies: {
        Row: {
          author_avatar: string | null
          author_id: string
          author_name: string
          body: string
          created_at: string
          id: string
          images: string[]
          staff: boolean
          thread_id: string
        }
        Insert: {
          author_avatar?: string | null
          author_id: string
          author_name: string
          body: string
          created_at?: string
          id?: string
          images?: string[]
          staff?: boolean
          thread_id: string
        }
        Update: {
          author_avatar?: string | null
          author_id?: string
          author_name?: string
          body?: string
          created_at?: string
          id?: string
          images?: string[]
          staff?: boolean
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_replies_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "support_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      support_threads: {
        Row: {
          answer_id: string | null
          author_avatar: string | null
          author_id: string
          author_name: string
          body: string
          category: string
          created_at: string
          doc_slug: string | null
          id: string
          images: string[]
          last_activity_at: string
          pinned: boolean
          reply_count: number
          status: string
          title: string
        }
        Insert: {
          answer_id?: string | null
          author_avatar?: string | null
          author_id: string
          author_name: string
          body: string
          category?: string
          created_at?: string
          doc_slug?: string | null
          id?: string
          images?: string[]
          last_activity_at?: string
          pinned?: boolean
          reply_count?: number
          status?: string
          title: string
        }
        Update: {
          answer_id?: string | null
          author_avatar?: string | null
          author_id?: string
          author_name?: string
          body?: string
          category?: string
          created_at?: string
          doc_slug?: string | null
          id?: string
          images?: string[]
          last_activity_at?: string
          pinned?: boolean
          reply_count?: number
          status?: string
          title?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
