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
      cart_events: {
        Row: {
          created_at: string
          device: string | null
          event: string
          id: string
          price: number | null
          product_id: string | null
          product_name: string | null
          session_id: string | null
          size: string | null
          value: number | null
        }
        Insert: {
          created_at?: string
          device?: string | null
          event: string
          id?: string
          price?: number | null
          product_id?: string | null
          product_name?: string | null
          session_id?: string | null
          size?: string | null
          value?: number | null
        }
        Update: {
          created_at?: string
          device?: string | null
          event?: string
          id?: string
          price?: number | null
          product_id?: string | null
          product_name?: string | null
          session_id?: string | null
          size?: string | null
          value?: number | null
        }
        Relationships: []
      }
      customer_order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          product_id: string
          product_name: string
          product_sku: string
          quantity: number
          size: string
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          product_id: string
          product_name: string
          product_sku: string
          quantity: number
          size: string
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          product_id?: string
          product_name?: string
          product_sku?: string
          quantity?: number
          size?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "customer_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "customer_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_grants: {
        Row: {
          activated_at: string | null
          amount: number
          created_at: string
          expires_at: string | null
          id: string
          order_id: string | null
          ready_notified_at: string | null
          remaining: number
          reminded_at: string | null
          source: string
          status: string
          valid_days: number
          wallet_id: string
        }
        Insert: {
          activated_at?: string | null
          amount: number
          created_at?: string
          expires_at?: string | null
          id?: string
          order_id?: string | null
          ready_notified_at?: string | null
          remaining: number
          reminded_at?: string | null
          source: string
          status?: string
          valid_days?: number
          wallet_id: string
        }
        Update: {
          activated_at?: string | null
          amount?: number
          created_at?: string
          expires_at?: string | null
          id?: string
          order_id?: string | null
          ready_notified_at?: string | null
          remaining?: number
          reminded_at?: string | null
          source?: string
          status?: string
          valid_days?: number
          wallet_id?: string
        }
        Relationships: []
      }
      credit_spends: {
        Row: {
          amount: number
          created_at: string
          grant_id: string
          id: string
          order_id: string | null
          reversed_at: string | null
          wallet_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          grant_id: string
          id?: string
          order_id?: string | null
          reversed_at?: string | null
          wallet_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          grant_id?: string
          id?: string
          order_id?: string | null
          reversed_at?: string | null
          wallet_id?: string
        }
        Relationships: []
      }
      credit_wallets: {
        Row: {
          code: string
          created_at: string
          email: string | null
          id: string
          kind: string
          name: string | null
          phone_key: string | null
        }
        Insert: {
          code: string
          created_at?: string
          email?: string | null
          id?: string
          kind?: string
          name?: string | null
          phone_key?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          email?: string | null
          id?: string
          kind?: string
          name?: string | null
          phone_key?: string | null
        }
        Relationships: []
      }
      customer_orders: {
        Row: {
          created_at: string
          credit_earned: number
          credit_used: number
          customer_email: string
          customer_name: string
          customer_phone: string
          discount: number
          id: string
          note: string | null
          order_number: string
          paketomat_reminder_at: string | null
          payment_method: string
          pickup_point: string | null
          promo_code: string | null
          promo_pct: number
          shipping_address: string
          shipping_city: string
          shipping_cost: number
          shipping_country: string
          shipping_method: string
          shipping_postal: string
          status: Database["public"]["Enums"]["customer_order_status"]
          subtotal: number
          total: number
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          credit_earned?: number
          credit_used?: number
          customer_email: string
          customer_name: string
          customer_phone: string
          discount?: number
          id?: string
          note?: string | null
          order_number?: string
          paketomat_reminder_at?: string | null
          payment_method?: string
          pickup_point?: string | null
          promo_code?: string | null
          promo_pct?: number
          shipping_address: string
          shipping_city: string
          shipping_cost?: number
          shipping_country?: string
          shipping_method?: string
          shipping_postal: string
          status?: Database["public"]["Enums"]["customer_order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          credit_earned?: number
          credit_used?: number
          customer_email?: string
          customer_name?: string
          customer_phone?: string
          discount?: number
          id?: string
          note?: string | null
          order_number?: string
          paketomat_reminder_at?: string | null
          payment_method?: string
          pickup_point?: string | null
          promo_code?: string | null
          promo_pct?: number
          shipping_address?: string
          shipping_city?: string
          shipping_cost?: number
          shipping_country?: string
          shipping_method?: string
          shipping_postal?: string
          status?: Database["public"]["Enums"]["customer_order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          product_id: string
          quantity: number
          size: string
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          product_id: string
          quantity: number
          size: string
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          product_id?: string
          quantity?: number
          size?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_public"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          created_at: string
          id: string
          note: string | null
          order_number: string
          status: Database["public"]["Enums"]["order_status"]
          submitted_at: string | null
          total_pieces: number
          total_value: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          order_number?: string
          status?: Database["public"]["Enums"]["order_status"]
          submitted_at?: string | null
          total_pieces?: number
          total_value?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          order_number?: string
          status?: Database["public"]["Enums"]["order_status"]
          submitted_at?: string | null
          total_pieces?: number
          total_value?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          active: boolean
          category: Database["public"]["Enums"]["product_category"]
          color: string
          composition: string | null
          created_at: string
          delivery: string
          description: string | null
          fabric: string
          fabric_oz: number | null
          fit: Database["public"]["Enums"]["product_fit"]
          gallery: string[]
          id: string
          image_url: string | null
          inseam_cm: Json | null
          model_height_cm: number | null
          moq: number
          name: string
          on_sale: boolean
          pack_distribution: Json | null
          retail: number
          sizes: string[]
          sku: string
          slug: string
          sort_order: number
          updated_at: string
          wash_finish: string | null
          weight: string
          wholesale: number
        }
        Insert: {
          active?: boolean
          category: Database["public"]["Enums"]["product_category"]
          color: string
          composition?: string | null
          created_at?: string
          delivery?: string
          description?: string | null
          fabric: string
          fabric_oz?: number | null
          fit: Database["public"]["Enums"]["product_fit"]
          gallery?: string[]
          id?: string
          image_url?: string | null
          inseam_cm?: Json | null
          model_height_cm?: number | null
          moq?: number
          name: string
          on_sale?: boolean
          pack_distribution?: Json | null
          retail: number
          sizes?: string[]
          sku: string
          slug: string
          sort_order?: number
          updated_at?: string
          wash_finish?: string | null
          weight: string
          wholesale: number
        }
        Update: {
          active?: boolean
          category?: Database["public"]["Enums"]["product_category"]
          color?: string
          composition?: string | null
          created_at?: string
          delivery?: string
          description?: string | null
          fabric?: string
          fabric_oz?: number | null
          fit?: Database["public"]["Enums"]["product_fit"]
          gallery?: string[]
          id?: string
          image_url?: string | null
          inseam_cm?: Json | null
          model_height_cm?: number | null
          moq?: number
          name?: string
          on_sale?: boolean
          pack_distribution?: Json | null
          retail?: number
          sizes?: string[]
          sku?: string
          slug?: string
          sort_order?: number
          updated_at?: string
          wash_finish?: string | null
          weight?: string
          wholesale?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          boutique_name: string | null
          categories: string[] | null
          city: string | null
          contact_person: string | null
          country: string | null
          created_at: string
          email: string
          id: string
          instagram: string | null
          message: string | null
          monthly_qty: string | null
          phone: string | null
          status: Database["public"]["Enums"]["partner_status"]
          store_type: string | null
          updated_at: string
          website: string | null
        }
        Insert: {
          boutique_name?: string | null
          categories?: string[] | null
          city?: string | null
          contact_person?: string | null
          country?: string | null
          created_at?: string
          email: string
          id: string
          instagram?: string | null
          message?: string | null
          monthly_qty?: string | null
          phone?: string | null
          status?: Database["public"]["Enums"]["partner_status"]
          store_type?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          boutique_name?: string | null
          categories?: string[] | null
          city?: string | null
          contact_person?: string | null
          country?: string | null
          created_at?: string
          email?: string
          id?: string
          instagram?: string | null
          message?: string | null
          monthly_qty?: string | null
          phone?: string | null
          status?: Database["public"]["Enums"]["partner_status"]
          store_type?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      sample_requests: {
        Row: {
          created_at: string
          id: string
          note: string | null
          product_id: string
          size: string
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          product_id: string
          size: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          product_id?: string
          size?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sample_requests_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sample_requests_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_public"
            referencedColumns: ["id"]
          },
        ]
      }
      site_assets: {
        Row: {
          alt: string | null
          key: string
          updated_at: string
          updated_by: string | null
          url: string
        }
        Insert: {
          alt?: string | null
          key: string
          updated_at?: string
          updated_by?: string | null
          url: string
        }
        Update: {
          alt?: string | null
          key?: string
          updated_at?: string
          updated_by?: string | null
          url?: string
        }
        Relationships: []
      }
      stock: {
        Row: {
          id: string
          product_id: string
          quantity: number
          size: string
          updated_at: string
        }
        Insert: {
          id?: string
          product_id: string
          quantity?: number
          size: string
          updated_at?: string
        }
        Update: {
          id?: string
          product_id?: string
          quantity?: number
          size?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_public"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
    }
    Views: {
      products_public: {
        Row: {
          active: boolean | null
          category: Database["public"]["Enums"]["product_category"] | null
          color: string | null
          created_at: string | null
          delivery: string | null
          description: string | null
          fabric: string | null
          fit: Database["public"]["Enums"]["product_fit"] | null
          gallery: string[] | null
          id: string | null
          image_url: string | null
          inseam_cm: Json | null
          model_height_cm: number | null
          moq: number | null
          name: string | null
          retail: number | null
          sizes: string[] | null
          sku: string | null
          slug: string | null
          sort_order: number | null
          updated_at: string | null
          weight: string | null
        }
        Insert: {
          active?: boolean | null
          category?: Database["public"]["Enums"]["product_category"] | null
          color?: string | null
          created_at?: string | null
          delivery?: string | null
          description?: string | null
          fabric?: string | null
          fit?: Database["public"]["Enums"]["product_fit"] | null
          gallery?: string[] | null
          id?: string | null
          image_url?: string | null
          moq?: number | null
          name?: string | null
          retail?: number | null
          sizes?: string[] | null
          sku?: string | null
          slug?: string | null
          sort_order?: number | null
          updated_at?: string | null
          weight?: string | null
        }
        Update: {
          active?: boolean | null
          category?: Database["public"]["Enums"]["product_category"] | null
          color?: string | null
          created_at?: string | null
          delivery?: string | null
          description?: string | null
          fabric?: string | null
          fit?: Database["public"]["Enums"]["product_fit"] | null
          gallery?: string[] | null
          id?: string | null
          image_url?: string | null
          moq?: number | null
          name?: string | null
          retail?: number | null
          sizes?: string[] | null
          sku?: string | null
          slug?: string | null
          sort_order?: number | null
          updated_at?: string | null
          weight?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      credit_reward: {
        Args: {
          p_amount: number
          p_email: string
          p_name: string
          p_new_code: string
          p_order: string
          p_phone_key: string
          p_valid_days?: number
        }
        Returns: {
          wallet_code: string
          wallet_created: boolean
        }[]
      }
      credit_spend: {
        Args: { p_amount: number; p_code: string; p_order: string }
        Returns: number
      }
      credit_wallet_state: {
        Args: { p_code: string }
        Returns: {
          balance: number
          next_expiry: string | null
          next_expiry_amount: number
          pending: number
          wallet_id: string
        }[]
      }
      get_stock_availability: {
        Args: never
        Returns: {
          in_stock: boolean
          product_id: string
          size: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "partner"
      customer_order_status:
        | "pending"
        | "confirmed"
        | "shipped"
        | "delivered"
        | "cancelled"
      order_status:
        | "draft"
        | "submitted"
        | "confirmed"
        | "shipped"
        | "cancelled"
      partner_status: "pending" | "approved" | "rejected"
      product_category: "jeans" | "chino" | "cargo"
      product_fit:
        | "Slim"
        | "Regular Slim"
        | "Relaxed"
        | "Cargo"
        | "Bootcut"
        | "Flare"
        | "Cropped"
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
      app_role: ["admin", "partner"],
      customer_order_status: [
        "pending",
        "confirmed",
        "shipped",
        "delivered",
        "cancelled",
      ],
      order_status: ["draft", "submitted", "confirmed", "shipped", "cancelled"],
      partner_status: ["pending", "approved", "rejected"],
      product_category: ["jeans", "chino", "cargo"],
      product_fit: [
        "Slim",
        "Regular Slim",
        "Relaxed",
        "Cargo",
        "Bootcut",
        "Flare",
        "Cropped",
      ],
    },
  },
} as const
