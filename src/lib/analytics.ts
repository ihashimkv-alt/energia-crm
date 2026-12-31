import type {
  AppNotification,
  CRMState,
  Invoice,
  Order,
  Payment,
} from "./types";
import {
  daysBetweenISO,
  formatSAR,
  getMonthFromISO,
  getYearFromISO,
  todayISO,
} from "./utils";

export function getInvoicePaidAmount(invoiceId: string, payments: Payment[]): number {
  return payments
    .filter((p) => p.invoice_id === invoiceId)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
}

export type DerivedInvoiceStatus =
  | "Paid"
  | "Overdue"
  | "Due Soon"
  | "Partially Paid"
  | "Upcoming";

export function getInvoiceStatus(
  invoice: Invoice,
  payments: Payment[],
  dueSoonDays = 7,
  today = todayISO()
): {
  status: DerivedInvoiceStatus;
  paid: number;
  balance: number;
  daysUntilDue: number;
} {
  const paid = getInvoicePaidAmount(invoice.id, payments);
  const balance = Math.max(0, Number(invoice.amount || 0) - paid);
  const daysUntilDue = daysBetweenISO(today, invoice.due_date);

  if (balance <= 0.009) {
    return { status: "Paid", paid, balance: 0, daysUntilDue };
  }
  if (daysUntilDue < 0) {
    return { status: "Overdue", paid, balance, daysUntilDue };
  }
  if (daysUntilDue <= dueSoonDays) {
    return { status: "Due Soon", paid, balance, daysUntilDue };
  }
  if (paid > 0) {
    return { status: "Partially Paid", paid, balance, daysUntilDue };
  }
  return { status: "Upcoming", paid, balance, daysUntilDue };
}

export function getOrderStatus(
  order: Order,
  today = todayISO()
): "Delivered" | "No date" | "Past expected date" | "Due" {
  if (order.delivered) return "Delivered";
  if (!order.expected_delivery_date) return "No date";
  if (order.expected_delivery_date < today) return "Past expected date";
  return "Due";
}

export function getOrderInvoicedAmount(orderId: string, invoices: Invoice[]): number {
  return invoices
    .filter((inv) => inv.order_id === orderId)
    .reduce((sum, inv) => sum + Number(inv.amount || 0), 0);
}

/**
 * Computes auto Achieved Sales by month for a given year from INVOICE DATE
 */
export function getMonthlyAchievedAuto(state: CRMState, year: number): number[] {
  const totals = new Array(12).fill(0);
  for (const inv of state.invoices) {
    const invYear = inv.year || getYearFromISO(inv.invoice_date);
    if (invYear !== year) continue;
    const m = getMonthFromISO(inv.invoice_date);
    totals[m - 1] += Number(inv.amount || 0);
  }
  return totals;
}

/**
 * Computes effective Achieved Sales by month (manual override if set, else auto from Invoice Date)
 */
export function getMonthlyAchievedEffective(
  state: CRMState,
  year: number
): { month: number; auto: number; override: number | null; reason: string; effective: number }[] {
  const autoArr = getMonthlyAchievedAuto(state, year);
  return Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const ov = state.monthly_achieved_overrides.find(
      (o) => o.year === year && o.month === m
    );
    return {
      month: m,
      auto: autoArr[idx],
      override: ov ? Number(ov.override_amount) : null,
      reason: ov?.reason ?? "",
      effective: ov ? Number(ov.override_amount) : autoArr[idx],
    };
  });
}

export function getMonthlyTargetsArray(state: CRMState, year: number): number[] {
  const arr = new Array(12).fill(1000000);
  for (const t of state.monthly_targets) {
    if (t.year === year && t.month >= 1 && t.month <= 12) {
      arr[t.month - 1] = Number(t.target_amount || 0);
    }
  }
  return arr;
}

export function getCustomerMonthlyAchieved(
  state: CRMState,
  year: number,
  customerId: string
): number[] {
  const totals = new Array(12).fill(0);
  for (const inv of state.invoices) {
    if (inv.customer_id !== customerId) continue;
    const invYear = inv.year || getYearFromISO(inv.invoice_date);
    if (invYear !== year) continue;
    const m = getMonthFromISO(inv.invoice_date);
    totals[m - 1] += Number(inv.amount || 0);
  }
  return totals;
}

export function computeNotifications(state: CRMState, year: number): AppNotification[] {
  const fy = state.fiscal_years.find((f) => f.year === year);
  const dueSoonDays = fy?.due_soon_days ?? 7;
  const today = todayISO();
  const custMap = new Map(state.customers.map((c) => [c.id, c.name]));
  const items: AppNotification[] = [];

  // 1. Overdue & Due Soon Invoices
  for (const inv of state.invoices) {
    const info = getInvoiceStatus(inv, state.payments, dueSoonDays, today);
    const cname = custMap.get(inv.customer_id) || "Customer";
    if (info.status === "Overdue") {
      items.push({
        id: `inv-ov-${inv.id}`,
        type: "payment_overdue",
        severity: "critical",
        title: `Overdue payment: ${cname}`,
        subtitle: `${inv.invoice_no || "Invoice"} • Balance ${formatSAR(info.balance, 0)} (${Math.abs(info.daysUntilDue)}d overdue)`,
        date: inv.due_date,
        href: "/payments",
      });
    } else if (info.status === "Due Soon") {
      items.push({
        id: `inv-due-${inv.id}`,
        type: "payment_due_soon",
        severity: "warning",
        title: `Payment due ${info.daysUntilDue === 0 ? "today" : `in ${info.daysUntilDue}d`}: ${cname}`,
        subtitle: `${inv.invoice_no || "Invoice"} • Balance ${formatSAR(info.balance, 0)}`,
        date: inv.due_date,
        href: "/payments",
      });
    }
  }

  // 2. Past-due pending orders
  for (const ord of state.orders) {
    const st = getOrderStatus(ord, today);
    if (st === "Past expected date") {
      const cname = custMap.get(ord.customer_id) || "Customer";
      items.push({
        id: `ord-ov-${ord.id}`,
        type: "order_overdue",
        severity: "warning",
        title: `Pending order past date: ${cname}`,
        subtitle: `${ord.item_summary || ord.pr_po_no || "Order"} • ${formatSAR(ord.amount, 0)}`,
        date: ord.expected_delivery_date || today,
        href: "/orders",
      });
    }
  }

  // 3. Visit plans due today or within 2 days
  for (const vp of state.visit_plans) {
    if (vp.status !== "Planned") continue;
    const diff = daysBetweenISO(today, vp.planned_date);
    if (diff >= -1 && diff <= 2) {
      const cname = custMap.get(vp.customer_id) || "Customer";
      items.push({
        id: `vp-${vp.id}`,
        type: "visit_today",
        severity: diff < 0 ? "warning" : "info",
        title: `Planned visit ${diff === 0 ? "today" : diff < 0 ? "missed" : `in ${diff}d`}: ${cname}`,
        subtitle: `${vp.visit_type}${vp.planned_time ? ` at ${vp.planned_time}` : ""}${vp.purpose ? ` • ${vp.purpose}` : ""}`,
        date: vp.planned_date,
        href: "/visits/plans",
      });
    }
  }

  // 4. Follow-up actions from Daily Visit Reports due within 3 days or overdue
  for (const r of state.daily_visit_reports) {
    if (!r.action_needed || !r.action_date) continue;
    const diff = daysBetweenISO(today, r.action_date);
    if (diff <= 3 && diff >= -14) {
      const cname = custMap.get(r.customer_id) || "Customer";
      items.push({
        id: `act-${r.id}`,
        type: "action_due",
        severity: diff < 0 ? "critical" : diff === 0 ? "warning" : "info",
        title: `Action: ${r.action_needed} — ${cname}`,
        subtitle: `${diff < 0 ? `${Math.abs(diff)}d overdue` : diff === 0 ? "Due today" : `Due in ${diff}d`} (${r.action_date})`,
        date: r.action_date,
        href: "/visits/reports",
      });
    }
  }

  const order = { critical: 0, warning: 1, info: 2 };
  return items.sort((a, b) => {
    const sev = order[a.severity] - order[b.severity];
    if (sev !== 0) return sev;
    return a.date.localeCompare(b.date);
  });
}
