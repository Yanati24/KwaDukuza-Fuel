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
      bulk_purchases: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          invoice_number: string | null
          notes: string | null
          price_per_litre: number
          purchase_date: string
          remaining_litres: number
          supplier_name: string | null
          total_cost: number
          total_litres: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_number?: string | null
          notes?: string | null
          price_per_litre: number
          purchase_date?: string
          remaining_litres: number
          supplier_name?: string | null
          total_cost: number
          total_litres: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_number?: string | null
          notes?: string | null
          price_per_litre?: number
          purchase_date?: string
          remaining_litres?: number
          supplier_name?: string | null
          total_cost?: number
          total_litres?: number
          updated_at?: string
        }
        Relationships: []
      }
      daily_reconciliations: {
        Row: {
          closing_meter_reading: number
          created_at: string
          id: string
          meter_litres_sold: number | null
          notes: string | null
          opening_meter_reading: number
          reconciled_by: string | null
          reconciliation_date: string
          status: string | null
          system_litres_dispensed: number
          variance_litres: number | null
          variance_percentage: number | null
        }
        Insert: {
          closing_meter_reading: number
          created_at?: string
          id?: string
          meter_litres_sold?: number | null
          notes?: string | null
          opening_meter_reading: number
          reconciled_by?: string | null
          reconciliation_date: string
          status?: string | null
          system_litres_dispensed?: number
          variance_litres?: number | null
          variance_percentage?: number | null
        }
        Update: {
          closing_meter_reading?: number
          created_at?: string
          id?: string
          meter_litres_sold?: number | null
          notes?: string | null
          opening_meter_reading?: number
          reconciled_by?: string | null
          reconciliation_date?: string
          status?: string | null
          system_litres_dispensed?: number
          variance_litres?: number | null
          variance_percentage?: number | null
        }
        Relationships: []
      }
      fuel_inventory: {
        Row: {
          current_stock_litres: number
          id: string
          last_meter_reading: number | null
          last_reconciliation_date: string | null
          notes: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          current_stock_litres?: number
          id?: string
          last_meter_reading?: number | null
          last_reconciliation_date?: string | null
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          current_stock_litres?: number
          id?: string
          last_meter_reading?: number | null
          last_reconciliation_date?: string | null
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      fuel_transactions: {
        Row: {
          attendant_id: string
          bulk_purchase_id: string | null
          cost_per_litre: number | null
          created_at: string
          disc_photo_url: string | null
          disc_scan_verified: boolean
          id: string
          litres: number
          meter_after_photo_url: string | null
          meter_before_photo_url: string | null
          meter_reading_after: number | null
          meter_reading_before: number | null
          meter_scan_verified: boolean
          notes: string | null
          ocr_confidence_disc: number | null
          ocr_confidence_meter: number | null
          price_per_litre: number
          rebate_amount: number
          total_amount: number
          transaction_date: string
          vehicle_id: string
        }
        Insert: {
          attendant_id: string
          bulk_purchase_id?: string | null
          cost_per_litre?: number | null
          created_at?: string
          disc_photo_url?: string | null
          disc_scan_verified?: boolean
          id?: string
          litres: number
          meter_after_photo_url?: string | null
          meter_before_photo_url?: string | null
          meter_reading_after?: number | null
          meter_reading_before?: number | null
          meter_scan_verified?: boolean
          notes?: string | null
          ocr_confidence_disc?: number | null
          ocr_confidence_meter?: number | null
          price_per_litre: number
          rebate_amount?: number
          total_amount: number
          transaction_date?: string
          vehicle_id: string
        }
        Update: {
          attendant_id?: string
          bulk_purchase_id?: string | null
          cost_per_litre?: number | null
          created_at?: string
          disc_photo_url?: string | null
          disc_scan_verified?: boolean
          id?: string
          litres?: number
          meter_after_photo_url?: string | null
          meter_before_photo_url?: string | null
          meter_reading_after?: number | null
          meter_reading_before?: number | null
          meter_scan_verified?: boolean
          notes?: string | null
          ocr_confidence_disc?: number | null
          ocr_confidence_meter?: number | null
          price_per_litre?: number
          rebate_amount?: number
          total_amount?: number
          transaction_date?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fuel_transactions_bulk_purchase_id_fkey"
            columns: ["bulk_purchase_id"]
            isOneToOne: false
            referencedRelation: "bulk_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fuel_transactions_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "consumption_analytics"
            referencedColumns: ["vehicle_id"]
          },
          {
            foreignKeyName: "fuel_transactions_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email: string
          full_name: string
          id?: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      rebate_settings: {
        Row: {
          created_at: string
          created_by: string | null
          effective_from: string
          id: string
          rebate_per_litre: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          rebate_per_litre?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          rebate_per_litre?: number
        }
        Relationships: []
      }
      taxi_owners: {
        Row: {
          address: string | null
          contact_number: string | null
          created_at: string
          email: string | null
          id: string
          owner_name: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          address?: string | null
          contact_number?: string | null
          created_at?: string
          email?: string | null
          id?: string
          owner_name: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: string | null
          contact_number?: string | null
          created_at?: string
          email?: string | null
          id?: string
          owner_name?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          created_at: string
          disc_number: string
          id: string
          is_active: boolean
          make: string | null
          model: string | null
          owner_id: string
          registration_number: string
          updated_at: string
          year: number | null
        }
        Insert: {
          created_at?: string
          disc_number: string
          id?: string
          is_active?: boolean
          make?: string | null
          model?: string | null
          owner_id: string
          registration_number: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          created_at?: string
          disc_number?: string
          id?: string
          is_active?: boolean
          make?: string | null
          model?: string | null
          owner_id?: string
          registration_number?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "consumption_analytics"
            referencedColumns: ["owner_id"]
          },
          {
            foreignKeyName: "vehicles_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "taxi_owners"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      consumption_analytics: {
        Row: {
          avg_litres_per_transaction: number | null
          day: string | null
          disc_number: string | null
          month: string | null
          owner_id: string | null
          owner_name: string | null
          registration_number: string | null
          total_amount: number | null
          total_litres: number | null
          total_rebate: number | null
          transaction_count: number | null
          vehicle_id: string | null
          week: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      consume_fuel_fifo: {
        Args: { litres_to_consume: number }
        Returns: {
          batch_id: string
          cost_per_litre: number
          litres_consumed: number
        }[]
      }
      get_current_fuel_cost: { Args: never; Returns: number }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "owner" | "attendant"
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
    Enums: {
      app_role: ["admin", "owner", "attendant"],
    },
  },
} as const
