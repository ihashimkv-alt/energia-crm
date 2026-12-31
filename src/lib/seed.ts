import type { CRMState } from "./types";

export function createInitialCRMState(): CRMState {
  const defaultTargets = Array.from({ length: 12 }, (_, idx) => ({
    id: `t-2027-${idx + 1}`,
    year: 2027,
    month: idx + 1,
    salesperson_name: "Hashim",
    target_amount: 1000000,
  }));

  return {
    fiscal_years: [
      {
        year: 2027,
        is_active: true,
        report_month: 1,
        due_soon_days: 7,
      },
    ],
    quote_categories: ["Consumables", "Welding Machines", "Budgetary"],
    monthly_targets: defaultTargets,
    monthly_achieved_overrides: [],
    // Starts completely empty per user requirement (no pre-seeded customer names)
    customers: [],
    customer_contacts: [],
    customer_consumables: [],
    customer_machines: [],
    customer_monthly_forecasts: [],
    material_forecasts: [],
    visit_plans: [],
    daily_visit_reports: [],
    quotes: [],
    orders: [],
    invoices: [],
    payments: [],
    lost_orders: [],
    attachments: [],
    current_user: {
      name: "Hashim",
      email: "hashim@energia.local",
      role: "admin",
    },
  };
}
