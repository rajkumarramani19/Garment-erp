import type { OrderStatus, ProductionStage, ApprovalStatus, TnaMilestone } from "./constants";

export type CheckinMode = "gps" | "qr" | "gps_or_qr" | "gps_and_qr";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          role: "admin" | "supervisor" | "accounts";
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["profiles"]["Row"]> & { id: string };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          style_number: string;
          lot_number: string | null;
          customer: string;
          order_qty: number;
          budgeted_cost_per_piece: number;
          order_value: number;
          status: OrderStatus;
          ship_date: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["orders"]["Row"]> & {
          style_number: string;
          customer: string;
          order_qty: number;
        };
        Update: Partial<Database["public"]["Tables"]["orders"]["Row"]>;
        Relationships: [];
      };
      order_status_log: {
        Row: {
          id: string;
          order_id: string;
          status: OrderStatus;
          changed_at: string;
          changed_by: string | null;
        };
        Insert: Partial<Database["public"]["Tables"]["order_status_log"]["Row"]> & {
          order_id: string;
          status: OrderStatus;
        };
        Update: Partial<Database["public"]["Tables"]["order_status_log"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "order_status_log_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      fabric_plan: {
        Row: {
          id: string;
          order_id: string;
          fabric_type: string;
          gsm: number | null;
          consumption_per_piece: number;
          wastage_percent: number;
          supplier: string | null;
          lead_time_days: number | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["fabric_plan"]["Row"]> & {
          order_id: string;
          fabric_type: string;
        };
        Update: Partial<Database["public"]["Tables"]["fabric_plan"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "fabric_plan_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      trims_bom: {
        Row: {
          id: string;
          order_id: string;
          trim_name: string;
          consumption_per_piece: number;
          supplier: string | null;
          lead_time_days: number | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["trims_bom"]["Row"]> & {
          order_id: string;
          trim_name: string;
        };
        Update: Partial<Database["public"]["Tables"]["trims_bom"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "trims_bom_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      stage_entries: {
        Row: {
          id: string;
          order_id: string;
          stage: ProductionStage;
          contractor_name: string;
          entry_date: string;
          qty_done: number;
          qty_rejected: number;
          qty_rework: number;
          approval_status: ApprovalStatus;
          approved_at: string | null;
          approved_by: string | null;
          notes: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["stage_entries"]["Row"]> & {
          order_id: string;
          stage: ProductionStage;
          contractor_name: string;
        };
        Update: Partial<Database["public"]["Tables"]["stage_entries"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "stage_entries_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      contractor_rates: {
        Row: {
          id: string;
          contractor_name: string;
          stage: ProductionStage;
          rate_per_piece: number;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["contractor_rates"]["Row"]> & {
          contractor_name: string;
          stage: ProductionStage;
        };
        Update: Partial<Database["public"]["Tables"]["contractor_rates"]["Row"]>;
        Relationships: [];
      };
      tna_milestones: {
        Row: {
          id: string;
          order_id: string;
          milestone: TnaMilestone;
          planned_date: string | null;
          actual_date: string | null;
          late_alert_sent: boolean;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["tna_milestones"]["Row"]> & {
          order_id: string;
          milestone: TnaMilestone;
        };
        Update: Partial<Database["public"]["Tables"]["tna_milestones"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "tna_milestones_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      whatsapp_log: {
        Row: {
          id: string;
          message: string;
          status: "sent" | "failed" | "skipped";
          related_type: string | null;
          related_id: string | null;
          error: string | null;
          sent_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["whatsapp_log"]["Row"]> & {
          message: string;
          status: "sent" | "failed" | "skipped";
        };
        Update: Partial<Database["public"]["Tables"]["whatsapp_log"]["Row"]>;
        Relationships: [];
      };
      employees: {
        Row: {
          id: string;
          code: string;
          name: string;
          department: string;
          designation: string;
          gender: "MALE" | "FEMALE" | "OTHER";
          phone: string | null;
          shift_start: string | null;
          company_id: string;
          monthly_salary: number;
          joined_on: string | null;
          left_on: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["employees"]["Row"]> & {
          code: string;
          name: string;
          department: string;
          designation: string;
          company_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["employees"]["Row"]>;
        Relationships: [];
      };
      attendance: {
        Row: {
          id: string;
          employee_id: string;
          work_date: string;
          login_time: string | null;
          logout_time: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["attendance"]["Row"]> & {
          employee_id: string;
          work_date: string;
        };
        Update: Partial<Database["public"]["Tables"]["attendance"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "attendance_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
        ];
      };
      holidays: {
        Row: { holiday_date: string; name: string; paid: boolean };
        Insert: { holiday_date: string; name: string; paid?: boolean };
        Update: Partial<Database["public"]["Tables"]["holidays"]["Row"]>;
        Relationships: [];
      };
      attendance_settings: {
        Row: {
          id: number;
          company_name: string;
          company_address: string;
          shift_name: string;
          shift_start: string;
          grace_minutes: number;
          full_day_hours: number;
          half_day_hours: number;
          weekly_off_day: number;
          salary_days: number;
          salary_hours_per_day: number;
          checkin_mode: CheckinMode;
        };
        Insert: Partial<Database["public"]["Tables"]["attendance_settings"]["Row"]>;
        Update: Partial<Database["public"]["Tables"]["attendance_settings"]["Row"]>;
        Relationships: [];
      };
      work_locations: {
        Row: {
          id: string;
          name: string;
          latitude: number;
          longitude: number;
          radius_m: number;
          qr_token: string;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["work_locations"]["Row"]> & {
          name: string;
          latitude: number;
          longitude: number;
        };
        Update: Partial<Database["public"]["Tables"]["work_locations"]["Row"]>;
        Relationships: [];
      };
      staff_logins: {
        Row: {
          employee_id: string;
          password_hash: string;
          failed_attempts: number;
          locked_until: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["staff_logins"]["Row"]> & {
          employee_id: string;
          password_hash: string;
        };
        Update: Partial<Database["public"]["Tables"]["staff_logins"]["Row"]>;
        Relationships: [];
      };
      staff_sessions: {
        Row: {
          token_hash: string;
          employee_id: string;
          expires_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["staff_sessions"]["Row"]> & {
          token_hash: string;
          employee_id: string;
          expires_at: string;
        };
        Update: Partial<Database["public"]["Tables"]["staff_sessions"]["Row"]>;
        Relationships: [];
      };
      attendance_punches: {
        Row: {
          id: string;
          employee_id: string;
          work_date: string;
          kind: "in" | "out";
          method: "gps" | "qr" | "gps_and_qr";
          location_name: string;
          distance_m: number | null;
          punched_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["attendance_punches"]["Row"]> & {
          employee_id: string;
          work_date: string;
          kind: "in" | "out";
          method: "gps" | "qr" | "gps_and_qr";
          location_name: string;
        };
        Update: Partial<Database["public"]["Tables"]["attendance_punches"]["Row"]>;
        Relationships: [];
      };
      companies: {
        Row: { id: string; name: string; address: string; created_at: string };
        Insert: { name: string; address?: string };
        Update: { name?: string; address?: string };
        Relationships: [];
      };
    };
    Views: {
      stage_entries_payable: {
        Row: Database["public"]["Tables"]["stage_entries"]["Row"] & { approved_qty: number };
        Relationships: [
          {
            foreignKeyName: "stage_entries_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      contractor_payable_summary: {
        Row: {
          contractor_name: string;
          stage: ProductionStage;
          approved_qty: number;
          rate_per_piece: number;
          payable_amount: number;
        };
        Relationships: [];
      };
      contractor_weekly_summary: {
        Row: {
          contractor_name: string;
          stage: ProductionStage;
          week_start: string;
          week_end: string;
          approved_qty: number;
          rate_per_piece: number;
          payable_amount: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      staff_sign_in: { Args: { p_phone: string; p_password: string }; Returns: StaffSignInResult };
      staff_set_password: { Args: { p_phone: string; p_name: string; p_password: string }; Returns: StaffSignInResult };
      staff_sign_out: { Args: { p_token: string }; Returns: undefined };
      staff_today: { Args: { p_token: string }; Returns: StaffToday | null };
      staff_punch: {
        Args: {
          p_token: string;
          p_kind: "in" | "out";
          p_latitude: number | null;
          p_longitude: number | null;
          p_accuracy: number | null;
          p_qr: string | null;
        };
        Returns: { ok: boolean; message: string };
      };
      staff_month: { Args: { p_token: string; p_month: string }; Returns: StaffMonth | null };
      staff_login_ids: { Args: Record<string, never>; Returns: string[] };
      reset_staff_login: { Args: { p_employee: string }; Returns: undefined };
    };
  };
}

export type Order = Database["public"]["Tables"]["orders"]["Row"];
export type OrderStatusLog = Database["public"]["Tables"]["order_status_log"]["Row"];
export type FabricPlanRow = Database["public"]["Tables"]["fabric_plan"]["Row"];
export type TrimsBomRow = Database["public"]["Tables"]["trims_bom"]["Row"];
export type StageEntry = Database["public"]["Tables"]["stage_entries"]["Row"];
export type ContractorRate = Database["public"]["Tables"]["contractor_rates"]["Row"];
export type TnaMilestoneRow = Database["public"]["Tables"]["tna_milestones"]["Row"];
export type WhatsappLogRow = Database["public"]["Tables"]["whatsapp_log"]["Row"];
export type ContractorPayableSummary = Database["public"]["Views"]["contractor_payable_summary"]["Row"];
export type ContractorWeeklySummary = Database["public"]["Views"]["contractor_weekly_summary"]["Row"];
export type Employee = Database["public"]["Tables"]["employees"]["Row"];
export type AttendanceRow = Database["public"]["Tables"]["attendance"]["Row"];
export type Holiday = Database["public"]["Tables"]["holidays"]["Row"];
export type AttendanceSettings = Database["public"]["Tables"]["attendance_settings"]["Row"];
export type WorkLocation = Database["public"]["Tables"]["work_locations"]["Row"];
export type Company = Database["public"]["Tables"]["companies"]["Row"];

export type StaffSignInResult = { token?: string; error?: string };

export type StaffToday = {
  name: string;
  work_date: string;
  time: string;
  login: string | null;
  logout: string | null;
  checkin_mode: CheckinMode;
};

export type StaffMonth = {
  employee: Pick<Employee, "name" | "monthly_salary" | "shift_start" | "joined_on" | "left_on">;
  settings: AttendanceSettings;
  holidays: Holiday[];
  punches: Pick<AttendanceRow, "work_date" | "login_time" | "logout_time">[];
};
