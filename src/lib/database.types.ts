import type { OrderStatus, ProductionStage, ApprovalStatus, TnaMilestone } from "./constants";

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
    Functions: Record<string, never>;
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
