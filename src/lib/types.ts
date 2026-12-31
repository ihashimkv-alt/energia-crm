export type PaymentTerms = "Cash" | "30 days" | "60 days" | "90 days";
export type VisitType = "Sales" | "Collection" | "Technical" | "Delivery";
export type VisitPriority = "Low" | "Normal" | "High";
export type VisitStatus = "Planned" | "Completed" | "Rescheduled" | "Cancelled";
export type QuoteStatus =
  | "Active"
  | "Under Negotiation"
  | "Follow-up"
  | "Won"
  | "Lost"
  | "On Hold";

export type ActionType =
  | "Call again"
  | "Email"
  | "Cold call"
  | "Visit again"
  | "Send quote"
  | "Payment follow-up"
  | "Other";

export type UserRole = "admin" | "manager" | "sales";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  active: boolean;
}

export interface FiscalYear {
  year: number;
  is_active: boolean;
  report_month: number; // 1-12
  due_soon_days: number; // default 7
}

export interface MonthlyTarget {
  id: string;
  year: number;
  month: number; // 1-12
  salesperson_name: string;
  target_amount: number;
}

export interface MonthlyAchievedOverride {
  id: string;
  year: number;
  month: number; // 1-12
  salesperson_name: string;
  override_amount: number;
  reason: string;
}

export interface Customer {
  id: string;
  name: string;
  address_location: string;
  payment_terms: PaymentTerms;
  is_important: boolean;
  date_started: string | null; // YYYY-MM-DD
  potential_value: number;
  notes: string;
  drive_url: string;
  owner_name: string;
  is_archived: boolean;
  created_at: string;
}

export interface CustomerContact {
  id: string;
  customer_id: string;
  department: string;
  contact_name: string;
  designation: string;
  phone: string;
  whatsapp: string;
  email: string;
  is_primary: boolean;
}

export interface CustomerConsumable {
  id: string;
  customer_id: string;
  item_name: string;
  brand: string;
  notes: string;
}

export interface CustomerMachine {
  id: string;
  customer_id: string;
  machine_name: string;
  brand: string;
  notes: string;
}

export interface CustomerMonthlyForecast {
  id: string;
  year: number;
  customer_id: string;
  month: number; // 1-12
  target_amount: number;
  forecast_amount: number;
}

export interface MaterialForecast {
  id: string;
  year: number;
  customer_id: string;
  material_name: string;
  brand: string;
  unit: string;
  quantity: number; // TOTAL quantity split evenly across start_month..end_month
  start_month: number; // 1-12
  end_month: number; // 1-12
  notes: string;
}

export interface VisitPlan {
  id: string;
  year: number;
  customer_id: string;
  planned_date: string; // YYYY-MM-DD
  planned_time: string;
  visit_type: VisitType;
  purpose: string;
  priority: VisitPriority;
  status: VisitStatus;
  owner_name: string;
}

export interface DailyVisitReport {
  id: string;
  year: number;
  customer_id: string;
  visit_plan_id: string | null;
  visit_date: string; // YYYY-MM-DD
  contact_met: string;
  visit_type: VisitType;
  gps_lat: number | null;
  gps_lng: number | null;
  gps_label: string;
  discussion: string;
  outcome: string;
  competitor_notes: string;
  next_visit_date: string | null;
  action_needed: string;
  action_date: string | null;
  manager_signed_off: boolean;
  signed_off_by: string;
  signed_off_at: string | null;
  manager_comment: string;
  owner_name: string;
  created_at: string;
}

export interface Quote {
  id: string;
  year: number;
  quote_no: string;
  category: string; // Consumables | Welding Machines | Budgetary | custom
  customer_id: string;
  product_summary: string;
  value: number;
  probability: number; // 0-100
  status: QuoteStatus;
  follow_up_date: string | null;
  notes: string;
  drive_url: string;
  owner_name: string;
  created_at: string;
}

export interface Order {
  id: string;
  year: number;
  quote_id: string | null;
  customer_id: string;
  item_summary: string;
  amount: number;
  supplier: string;
  pr_po_no: string;
  expected_delivery_date: string | null;
  delivered: boolean;
  delivered_date: string | null;
  notes: string;
  owner_name: string;
  created_at: string;
}

export interface Invoice {
  id: string;
  year: number;
  order_id: string | null;
  customer_id: string;
  invoice_no: string;
  invoice_date: string; // YYYY-MM-DD (drives Achieved Sales)
  amount: number;
  due_date: string; // YYYY-MM-DD
  follow_up_date: string | null;
  follow_up_notes: string;
  owner_name: string;
  created_at: string;
}

export interface Payment {
  id: string;
  invoice_id: string;
  payment_date: string; // YYYY-MM-DD
  amount: number;
  method: string;
  reference: string;
  notes: string;
}

export interface LostOrder {
  id: string;
  year: number;
  quote_id: string | null;
  customer_id: string;
  product_summary: string;
  amount: number;
  lost_reason: string;
  lost_date: string;
  owner_name: string;
  created_at: string;
}

export interface Attachment {
  id: string;
  entity_type: string;
  entity_id: string;
  file_name: string;
  storage_path: string;
  external_url: string;
  uploaded_at: string;
}

export interface CRMState {
  fiscal_years: FiscalYear[];
  quote_categories: string[];
  monthly_targets: MonthlyTarget[];
  monthly_achieved_overrides: MonthlyAchievedOverride[];
  customers: Customer[];
  customer_contacts: CustomerContact[];
  customer_consumables: CustomerConsumable[];
  customer_machines: CustomerMachine[];
  customer_monthly_forecasts: CustomerMonthlyForecast[];
  material_forecasts: MaterialForecast[];
  visit_plans: VisitPlan[];
  daily_visit_reports: DailyVisitReport[];
  quotes: Quote[];
  orders: Order[];
  invoices: Invoice[];
  payments: Payment[];
  lost_orders: LostOrder[];
  attachments: Attachment[];
  current_user: {
    name: string;
    email: string;
    role: UserRole;
  };
}

export interface AppNotification {
  id: string;
  type:
    | "payment_overdue"
    | "payment_due_soon"
    | "order_overdue"
    | "visit_today"
    | "action_due";
  severity: "critical" | "warning" | "info";
  title: string;
  subtitle: string;
  date: string;
  href: string;
}
