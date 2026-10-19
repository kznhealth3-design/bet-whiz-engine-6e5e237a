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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      app_config: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      bet_selections: {
        Row: {
          bet_id: string
          commence_time: string | null
          event_id: string
          id: string
          league: string
          market: string
          market_key: string
          market_outcomes: Json | null
          match_name: string
          odds: number
          pick: string
          point: number | null
          result: Database["public"]["Enums"]["bet_status"]
          score_summary: string | null
          sport_key: string
        }
        Insert: {
          bet_id: string
          commence_time?: string | null
          event_id: string
          id?: string
          league: string
          market: string
          market_key?: string
          market_outcomes?: Json | null
          match_name: string
          odds: number
          pick: string
          point?: number | null
          result?: Database["public"]["Enums"]["bet_status"]
          score_summary?: string | null
          sport_key: string
        }
        Update: {
          bet_id?: string
          commence_time?: string | null
          event_id?: string
          id?: string
          league?: string
          market?: string
          market_key?: string
          market_outcomes?: Json | null
          match_name?: string
          odds?: number
          pick?: string
          point?: number | null
          result?: Database["public"]["Enums"]["bet_status"]
          score_summary?: string | null
          sport_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "bet_selections_bet_id_fkey"
            columns: ["bet_id"]
            isOneToOne: false
            referencedRelation: "bets"
            referencedColumns: ["id"]
          },
        ]
      }
      bets: {
        Row: {
          bet_type: string
          bonus_used: number
          code: string
          created_at: string
          id: string
          payout: number
          pending_payout: number
          potential: number
          settled_at: string | null
          stake: number
          status: Database["public"]["Enums"]["bet_status"]
          total_odds: number
          user_id: string
        }
        Insert: {
          bet_type?: string
          bonus_used?: number
          code: string
          created_at?: string
          id?: string
          payout?: number
          pending_payout?: number
          potential: number
          settled_at?: string | null
          stake: number
          status?: Database["public"]["Enums"]["bet_status"]
          total_odds: number
          user_id: string
        }
        Update: {
          bet_type?: string
          bonus_used?: number
          code?: string
          created_at?: string
          id?: string
          payout?: number
          pending_payout?: number
          potential?: number
          settled_at?: string | null
          stake?: number
          status?: Database["public"]["Enums"]["bet_status"]
          total_odds?: number
          user_id?: string
        }
        Relationships: []
      }
      bonus_event_states: {
        Row: {
          checked_at: string
          commence_time: string
          completed: boolean
          event_id: string
          live: boolean
        }
        Insert: {
          checked_at?: string
          commence_time: string
          completed: boolean
          event_id: string
          live: boolean
        }
        Update: {
          checked_at?: string
          commence_time?: string
          completed?: boolean
          event_id?: string
          live?: boolean
        }
        Relationships: []
      }
      deposit_requests: {
        Row: {
          admin_hidden: boolean
          admin_note: string | null
          amount: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          expires_at: string
          id: string
          method: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_hidden?: boolean
          admin_note?: string | null
          amount: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          expires_at?: string
          id?: string
          method?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_hidden?: boolean
          admin_note?: string | null
          amount?: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          expires_at?: string
          id?: string
          method?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_verifications: {
        Row: {
          attempts: number
          code: string
          created_at: string
          expires_at: string
          user_id: string
        }
        Insert: {
          attempts?: number
          code: string
          created_at?: string
          expires_at?: string
          user_id: string
        }
        Update: {
          attempts?: number
          code?: string
          created_at?: string
          expires_at?: string
          user_id?: string
        }
        Relationships: []
      }
      feed_cache: {
        Row: {
          key: string
          payload: Json
          updated_at: string
        }
        Insert: {
          key: string
          payload: Json
          updated_at?: string
        }
        Update: {
          key?: string
          payload?: Json
          updated_at?: string
        }
        Relationships: []
      }
      kyc_requests: {
        Row: {
          admin_note: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          doc_id: string
          doc_type: string
          full_name: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_note?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          doc_id: string
          doc_type?: string
          full_name: string
          id?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          doc_id?: string
          doc_type?: string
          full_name?: string
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          kind: string
          read: boolean
          title: string
          user_id: string
        }
        Insert: {
          body?: string
          created_at?: string
          id?: string
          kind?: string
          read?: boolean
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          kind?: string
          read?: boolean
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          balance: number
          bonus: number
          bonus_locked: number
          cot_code: string | null
          country: string | null
          created_at: string
          currency: string
          date_of_birth: string | null
          deactivated_at: string | null
          display_name: string | null
          email: string | null
          email_notifications: boolean
          email_verified: boolean
          fee_reminder_sent_at: string | null
          first_name: string | null
          id: string
          insurance_activated_at: string | null
          insurance_expires_at: string | null
          insurance_status: string
          kyc_status: string
          last_login_at: string
          last_name: string | null
          membership_activated_at: string | null
          membership_expires_at: string | null
          membership_plan: string
          membership_status: string
          middle_name: string | null
          phone: string | null
          processing_fee_cleared: boolean
          terms_accepted_at: string | null
          vat_code: string | null
          vip_maintenance: boolean
        }
        Insert: {
          balance?: number
          bonus?: number
          bonus_locked?: number
          cot_code?: string | null
          country?: string | null
          created_at?: string
          currency?: string
          date_of_birth?: string | null
          deactivated_at?: string | null
          display_name?: string | null
          email?: string | null
          email_notifications?: boolean
          email_verified?: boolean
          fee_reminder_sent_at?: string | null
          first_name?: string | null
          id: string
          insurance_activated_at?: string | null
          insurance_expires_at?: string | null
          insurance_status?: string
          kyc_status?: string
          last_login_at?: string
          last_name?: string | null
          membership_activated_at?: string | null
          membership_expires_at?: string | null
          membership_plan?: string
          membership_status?: string
          middle_name?: string | null
          phone?: string | null
          processing_fee_cleared?: boolean
          terms_accepted_at?: string | null
          vat_code?: string | null
          vip_maintenance?: boolean
        }
        Update: {
          balance?: number
          bonus?: number
          bonus_locked?: number
          cot_code?: string | null
          country?: string | null
          created_at?: string
          currency?: string
          date_of_birth?: string | null
          deactivated_at?: string | null
          display_name?: string | null
          email?: string | null
          email_notifications?: boolean
          email_verified?: boolean
          fee_reminder_sent_at?: string | null
          first_name?: string | null
          id?: string
          insurance_activated_at?: string | null
          insurance_expires_at?: string | null
          insurance_status?: string
          kyc_status?: string
          last_login_at?: string
          last_name?: string | null
          membership_activated_at?: string | null
          membership_expires_at?: string | null
          membership_plan?: string
          membership_status?: string
          middle_name?: string | null
          phone?: string | null
          processing_fee_cleared?: boolean
          terms_accepted_at?: string | null
          vat_code?: string | null
          vip_maintenance?: boolean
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
      vip_picks: {
        Row: {
          active: boolean
          commence_time: string | null
          created_at: string
          created_by: string | null
          event_id: string | null
          group_id: string
          id: string
          league: string
          market: string
          market_key: string
          market_outcomes: Json | null
          match_name: string
          min_stake_usd: number
          note: string | null
          odds: number
          pick: string
          point: number | null
          resolved_odds: number | null
          resolved_pick: string | null
          resolved_point: number | null
          result: string | null
          score_summary: string | null
          settled_at: string | null
          sport_key: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          commence_time?: string | null
          created_at?: string
          created_by?: string | null
          event_id?: string | null
          group_id?: string
          id?: string
          league?: string
          market?: string
          market_key?: string
          market_outcomes?: Json | null
          match_name: string
          min_stake_usd?: number
          note?: string | null
          odds?: number
          pick: string
          point?: number | null
          resolved_odds?: number | null
          resolved_pick?: string | null
          resolved_point?: number | null
          result?: string | null
          score_summary?: string | null
          settled_at?: string | null
          sport_key?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          commence_time?: string | null
          created_at?: string
          created_by?: string | null
          event_id?: string | null
          group_id?: string
          id?: string
          league?: string
          market?: string
          market_key?: string
          market_outcomes?: Json | null
          match_name?: string
          min_stake_usd?: number
          note?: string | null
          odds?: number
          pick?: string
          point?: number | null
          resolved_odds?: number | null
          resolved_pick?: string | null
          resolved_point?: number | null
          result?: string | null
          score_summary?: string | null
          settled_at?: string | null
          sport_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount: number
          created_at: string
          id: string
          label: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          label: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          label?: string
          user_id?: string
        }
        Relationships: []
      }
      withdrawal_requests: {
        Row: {
          account_holder: string
          account_number: string
          admin_hidden: boolean
          admin_note: string | null
          amount: number
          amount_usd: number
          bank: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          doc_id: string | null
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          account_holder: string
          account_number: string
          admin_hidden?: boolean
          admin_note?: string | null
          amount: number
          amount_usd?: number
          bank: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          doc_id?: string | null
          id?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_holder?: string
          account_number?: string
          admin_hidden?: boolean
          admin_note?: string | null
          amount?: number
          amount_usd?: number
          bank?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          doc_id?: string | null
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activate_insurance: {
        Args: never
        Returns: {
          balance: number
          bonus: number
          bonus_locked: number
          cot_code: string | null
          country: string | null
          created_at: string
          currency: string
          date_of_birth: string | null
          deactivated_at: string | null
          display_name: string | null
          email: string | null
          email_notifications: boolean
          email_verified: boolean
          fee_reminder_sent_at: string | null
          first_name: string | null
          id: string
          insurance_activated_at: string | null
          insurance_expires_at: string | null
          insurance_status: string
          kyc_status: string
          last_login_at: string
          last_name: string | null
          membership_activated_at: string | null
          membership_expires_at: string | null
          membership_plan: string
          membership_status: string
          middle_name: string | null
          phone: string | null
          processing_fee_cleared: boolean
          terms_accepted_at: string | null
          vat_code: string | null
          vip_maintenance: boolean
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      activate_membership: {
        Args: { _plan?: string }
        Returns: {
          balance: number
          bonus: number
          bonus_locked: number
          cot_code: string | null
          country: string | null
          created_at: string
          currency: string
          date_of_birth: string | null
          deactivated_at: string | null
          display_name: string | null
          email: string | null
          email_notifications: boolean
          email_verified: boolean
          fee_reminder_sent_at: string | null
          first_name: string | null
          id: string
          insurance_activated_at: string | null
          insurance_expires_at: string | null
          insurance_status: string
          kyc_status: string
          last_login_at: string
          last_name: string | null
          membership_activated_at: string | null
          membership_expires_at: string | null
          membership_plan: string
          membership_status: string
          middle_name: string | null
          phone: string | null
          processing_fee_cleared: boolean
          terms_accepted_at: string | null
          vat_code: string | null
          vip_maintenance: boolean
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_activate_membership: {
        Args: { _plan?: string; _user_id: string }
        Returns: {
          balance: number
          bonus: number
          bonus_locked: number
          cot_code: string | null
          country: string | null
          created_at: string
          currency: string
          date_of_birth: string | null
          deactivated_at: string | null
          display_name: string | null
          email: string | null
          email_notifications: boolean
          email_verified: boolean
          fee_reminder_sent_at: string | null
          first_name: string | null
          id: string
          insurance_activated_at: string | null
          insurance_expires_at: string | null
          insurance_status: string
          kyc_status: string
          last_login_at: string
          last_name: string | null
          membership_activated_at: string | null
          membership_expires_at: string | null
          membership_plan: string
          membership_status: string
          middle_name: string | null
          phone: string | null
          processing_fee_cleared: boolean
          terms_accepted_at: string | null
          vat_code: string | null
          vip_maintenance: boolean
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_decide_deposit: {
        Args: { _amount?: number; _approve: boolean; _id: string }
        Returns: {
          admin_hidden: boolean
          admin_note: string | null
          amount: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          expires_at: string
          id: string
          method: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "deposit_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_decide_kyc: {
        Args: { _approve: boolean; _id: string; _note?: string }
        Returns: {
          admin_note: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          doc_id: string
          doc_type: string
          full_name: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "kyc_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_decide_withdrawal: {
        Args: { _approve: boolean; _id: string }
        Returns: {
          account_holder: string
          account_number: string
          admin_hidden: boolean
          admin_note: string | null
          amount: number
          amount_usd: number
          bank: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          doc_id: string | null
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "withdrawal_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_generate_cot: { Args: { _user_id: string }; Returns: string }
      admin_set_cot: {
        Args: { _code: string; _user_id: string }
        Returns: string
      }
      admin_set_vat: {
        Args: { _code: string; _user_id: string }
        Returns: string
      }
      admin_set_vip_maintenance: {
        Args: { _on: boolean; _user_id: string }
        Returns: boolean
      }
      expire_deposits: { Args: never; Returns: undefined }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      place_bet: {
        Args: { _selections: Json; _stake: number }
        Returns: string
      }
      release_pending_payouts: { Args: { _user_id: string }; Returns: number }
      request_deposit: {
        Args: { _amount: number; _method: string }
        Returns: {
          admin_hidden: boolean
          admin_note: string | null
          amount: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          expires_at: string
          id: string
          method: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "deposit_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      request_withdrawal: {
        Args: {
          _account: string
          _amount: number
          _amount_usd: number
          _bank: string
          _cot: string
          _doc: string
          _holder: string
          _vat: string
        }
        Returns: {
          account_holder: string
          account_number: string
          admin_hidden: boolean
          admin_note: string | null
          amount: number
          amount_usd: number
          bank: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          doc_id: string | null
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "withdrawal_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      settle_bet: { Args: { _bet_id: string }; Returns: string }
      submit_kyc: {
        Args: { _doc_id: string; _doc_type: string; _full_name: string }
        Returns: {
          admin_note: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          doc_id: string
          doc_type: string
          full_name: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "kyc_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      trigger_live_pulse: { Args: never; Returns: undefined }
      usd_to_local: {
        Args: { _currency: string; _usd: number }
        Returns: number
      }
      verify_vat: { Args: { _vat: string }; Returns: boolean }
      wallet_move: { Args: { _amount: number; _kind: string }; Returns: number }
    }
    Enums: {
      app_role: "admin" | "user"
      bet_status: "abierta" | "ganada" | "perdida" | "anulada"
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
      app_role: ["admin", "user"],
      bet_status: ["abierta", "ganada", "perdida", "anulada"],
    },
  },
} as const
