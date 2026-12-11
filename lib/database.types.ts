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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      affiliate_clicks: {
        Row: {
          clicked_at: string
          id: number
          listing_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          clicked_at?: string
          id?: never
          listing_id: string
          user_id?: string | null
        }
        Update: {
          clicked_at?: string
          id?: never
          listing_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_clicks_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_clicks_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "v_variant_best_price"
            referencedColumns: ["listing_id"]
          },
        ]
      }
      alert_notifications: {
        Row: {
          alert_id: string
          channel: string
          error: string | null
          id: number
          listing_id: string | null
          previous_price: number | null
          price: number
          provider_id: string | null
          sent_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          alert_id: string
          channel: string
          error?: string | null
          id?: never
          listing_id?: string | null
          previous_price?: number | null
          price: number
          provider_id?: string | null
          sent_at?: string
          status?: string
        }
        Update: {
          alert_id?: string
          channel?: string
          error?: string | null
          id?: never
          listing_id?: string | null
          previous_price?: number | null
          price?: number
          provider_id?: string | null
          sent_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "alert_notifications_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "price_alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alert_notifications_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alert_notifications_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "v_variant_best_price"
            referencedColumns: ["listing_id"]
          },
        ]
      }
      ingest_requests: {
        Row: {
          created_at: string
          id: number
          ip_hash: string
          query_norm: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          ip_hash: string
          query_norm: string
        }
        Update: {
          created_at?: string
          id?: never
          ip_hash?: string
          query_norm?: string
        }
        Relationships: []
      }
      listings: {
        Row: {
          affiliate_url: string | null
          check_interval: string
          created_at: string
          currency: string
          current_price: number | null
          external_id: string | null
          id: string
          in_stock: boolean
          last_checked_at: string | null
          list_price: number | null
          miss_count: number
          retailer_id: string
          shipping_cost: number | null
          source: string
          url: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          affiliate_url?: string | null
          check_interval?: string
          created_at?: string
          currency?: string
          current_price?: number | null
          external_id?: string | null
          id?: string
          in_stock?: boolean
          last_checked_at?: string | null
          list_price?: number | null
          miss_count?: number
          retailer_id: string
          shipping_cost?: number | null
          source?: string
          url: string
          variant_id: string
        }
        Update: {
          affiliate_url?: string | null
          check_interval?: string
          created_at?: string
          currency?: string
          current_price?: number | null
          external_id?: string | null
          id?: string
          in_stock?: boolean
          last_checked_at?: string | null
          list_price?: number | null
          miss_count?: number
          retailer_id?: string
          shipping_cost?: number | null
          source?: string
          url?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "listings_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      price_alerts: {
        Row: {
          alert_type: string
          baseline_price: number | null
          created_at: string
          id: string
          is_active: boolean
          last_notified_at: string | null
          last_notified_price: number | null
          min_drop_pct: number
          notify_email: boolean
          notify_sms: boolean
          target_price: number | null
          user_id: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          alert_type?: string
          baseline_price?: number | null
          created_at?: string
          id?: string
          is_active?: boolean
          last_notified_at?: string | null
          last_notified_price?: number | null
          min_drop_pct?: number
          notify_email?: boolean
          notify_sms?: boolean
          target_price?: number | null
          user_id: string
          variant_id: string
        }
        Update: {
          alert_type?: string
          baseline_price?: number | null
          created_at?: string
          id?: string
          is_active?: boolean
          last_notified_at?: string | null
          last_notified_price?: number | null
          min_drop_pct?: number
          notify_email?: boolean
          notify_sms?: boolean
          target_price?: number | null
          user_id?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_alerts_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      price_history: {
        Row: {
          id: number
          in_stock: boolean
          listing_id: string
          price: number
          recorded_at: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          in_stock: boolean
          listing_id: string
          price: number
          recorded_at?: string
        }
        Update: {
          id?: never
          in_stock?: boolean
          listing_id?: string
          price?: number
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_history_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_history_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "v_variant_best_price"
            referencedColumns: ["listing_id"]
          },
        ]
      }
      product_variants: {
        Row: {
          gtin: string | null
          id: string
          is_default: boolean
          product_id: string
          shade: string | null
          size_label: string | null
          size_ml: number | null
        }
        ComputedFields: never
        Insert: {
          gtin?: string | null
          id?: string
          is_default?: boolean
          product_id: string
          shade?: string | null
          size_label?: string | null
          size_ml?: number | null
        }
        Update: {
          gtin?: string | null
          id?: string
          is_default?: boolean
          product_id?: string
          shade?: string | null
          size_label?: string | null
          size_ml?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_summary"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          brand: string
          category: string
          created_at: string
          description: string | null
          gtin: string | null
          id: string
          image_candidates: string[]
          image_url: string | null
          is_tracked: boolean
          name: string
          refresh_attempted_at: string | null
          search_vector: unknown
          serp_page_token: string | null
          serp_product_id: string | null
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand: string
          category: string
          created_at?: string
          description?: string | null
          gtin?: string | null
          id?: string
          image_candidates?: string[]
          image_url?: string | null
          is_tracked?: boolean
          name: string
          refresh_attempted_at?: string | null
          search_vector?: never
          serp_page_token?: string | null
          serp_product_id?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          brand?: string
          category?: string
          created_at?: string
          description?: string | null
          gtin?: string | null
          id?: string
          image_candidates?: string[]
          image_url?: string | null
          is_tracked?: boolean
          name?: string
          refresh_attempted_at?: string | null
          search_vector?: never
          serp_page_token?: string | null
          serp_product_id?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email_opt_in: boolean
          id: string
          phone_e164: string | null
          phone_verified: boolean
          sms_opt_in: boolean
          sms_opt_in_at: string | null
          unsubscribe_token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          email_opt_in?: boolean
          id: string
          phone_e164?: string | null
          phone_verified?: boolean
          sms_opt_in?: boolean
          sms_opt_in_at?: string | null
          unsubscribe_token?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email_opt_in?: boolean
          id?: string
          phone_e164?: string | null
          phone_verified?: boolean
          sms_opt_in?: boolean
          sms_opt_in_at?: string | null
          unsubscribe_token?: string
        }
        Relationships: []
      }
      retailers: {
        Row: {
          affiliate_network: string | null
          created_at: string
          domain: string | null
          free_shipping_threshold: number | null
          id: string
          logo_url: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          affiliate_network?: string | null
          created_at?: string
          domain?: string | null
          free_shipping_threshold?: number | null
          id?: string
          logo_url?: string | null
          name: string
        }
        Update: {
          affiliate_network?: string | null
          created_at?: string
          domain?: string | null
          free_shipping_threshold?: number | null
          id?: string
          logo_url?: string | null
          name?: string
        }
        Relationships: []
      }
      search_queries: {
        Row: {
          ingested_at: string
          product_ids: string[]
          query_norm: string
        }
        ComputedFields: never
        Insert: {
          ingested_at?: string
          product_ids?: string[]
          query_norm: string
        }
        Update: {
          ingested_at?: string
          product_ids?: string[]
          query_norm?: string
        }
        Relationships: []
      }
      serpapi_usage: {
        Row: {
          calls: number
          month: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          calls?: number
          month: string
          updated_at?: string
        }
        Update: {
          calls?: number
          month?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_product_summary: {
        Row: {
          best_list_price: number | null
          brand: string | null
          category: string | null
          highest_list_price: number | null
          id: string | null
          image_url: string | null
          is_priced: boolean | null
          lowest_price: number | null
          name: string | null
          price_lookup_failed_at: string | null
          retailer_count: number | null
          slug: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_variant_90d_low: {
        Row: {
          low_90d: number | null
          variant_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "listings_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      v_variant_best_price: {
        Row: {
          best_price: number | null
          best_price_with_shipping: number | null
          listing_id: string | null
          retailer_id: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "listings_retailer_id_fkey"
            columns: ["retailer_id"]
            isOneToOne: false
            referencedRelation: "retailers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      check_app_secret: {
        Args: { candidate: string; secret_name: string }
        Returns: boolean
      }
      claim_due_alerts: {
        Args: {
          p_email_enabled: boolean
          p_limit?: number
          p_sms_enabled: boolean
        }
        Returns: {
          alert_id: string
          alert_type: string
          email: string
          listing_id: string
          old_notified_at: string
          old_notified_price: number
          phone_e164: string
          previous_price: number
          price: number
          product_brand: string
          product_image: string
          product_name: string
          product_slug: string
          retailer_name: string
          send_email: boolean
          send_sms: boolean
          target_price: number
          unsubscribe_token: string
          user_id: string
          variant_label: string
        }[]
      }
      due_products: {
        Args: { p_limit: number }
        Returns: {
          brand: string
          id: string
          name: string
          serp_page_token: string
          serp_product_id: string
        }[]
      }
      find_similar_product: {
        Args: { p_brand: string; p_min?: number; p_name: string }
        Returns: string
      }
      release_alert: {
        Args: { p_alert_id: string; p_at: string; p_price: number }
        Returns: undefined
      }
      search_products: {
        Args: { max_results?: number; q: string }
        Returns: {
          best_list_price: number | null
          brand: string | null
          category: string | null
          highest_list_price: number | null
          id: string | null
          image_url: string | null
          is_priced: boolean | null
          lowest_price: number | null
          name: string | null
          price_lookup_failed_at: string | null
          retailer_count: number | null
          slug: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "v_product_summary"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      serpapi_try_consume: {
        Args: { monthly_limit: number; n: number }
        Returns: boolean
      }
      unsubscribe_email: { Args: { p_token: string }; Returns: boolean }
      weekly_savings: { Args: Record<PropertyKey, never>; Returns: number }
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
