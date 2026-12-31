"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CRMState } from "@/lib/types";
import { createInitialCRMState } from "@/lib/seed";

/**
 * Loads the full CRMState from Supabase PostgreSQL tables.
 */
export async function loadCRMStateFromSupabase(
  sb: SupabaseClient
): Promise<CRMState> {
  const base = createInitialCRMState();

  const [
    fiscalYearsRes,
    quoteCatsRes,
    monthlyTargetsRes,
    overridesRes,
    customersRes,
    contactsRes,
    consumablesRes,
    machinesRes,
    custForecastsRes,
    materialForecastsRes,
    visitPlansRes,
    visitReportsRes,
    quotesRes,
    ordersRes,
    invoicesRes,
    paymentsRes,
    lostOrdersRes,
    attachmentsRes,
  ] = await Promise.all([
    sb.from("fiscal_years").select("*").order("year", { ascending: true }),
    sb.from("quote_categories").select("*").order("sort_order", { ascending: true }),
    sb.from("monthly_targets").select("*"),
    sb.from("monthly_achieved_overrides").select("*"),
    sb.from("customers").select("*").order("name", { ascending: true }),
    sb.from("customer_contacts").select("*"),
    sb.from("customer_consumables").select("*"),
    sb.from("customer_machines").select("*"),
    sb.from("customer_monthly_forecasts").select("*"),
    sb.from("material_forecasts").select("*"),
    sb.from("visit_plans").select("*").order("planned_date", { ascending: false }),
    sb.from("daily_visit_reports").select("*").order("visit_date", { ascending: false }),
    sb.from("quotes").select("*").order("created_at", { ascending: false }),
    sb.from("orders").select("*").order("created_at", { ascending: false }),
    sb.from("invoices").select("*").order("due_date", { ascending: true }),
    sb.from("payments").select("*").order("payment_date", { ascending: false }),
    sb.from("lost_orders").select("*").order("lost_date", { ascending: false }),
    sb.from("attachments").select("*"),
  ]);

  const fiscal_years =
    fiscalYearsRes.data && fiscalYearsRes.data.length > 0
      ? fiscalYearsRes.data.map((f) => ({
          year: Number(f.year),
          is_active: Boolean(f.is_active),
          report_month: Number(f.report_month || 1),
          due_soon_days: Number(f.due_soon_days || 7),
        }))
      : base.fiscal_years;

  const quote_categories =
    quoteCatsRes.data && quoteCatsRes.data.length > 0
      ? quoteCatsRes.data.map((c) => String(c.name))
      : base.quote_categories;

  const monthly_targets =
    monthlyTargetsRes.data && monthlyTargetsRes.data.length > 0
      ? monthlyTargetsRes.data.map((t) => ({
          id: String(t.id),
          year: Number(t.year),
          month: Number(t.month),
          salesperson_name: String(t.salesperson_name || "Hashim"),
          target_amount: Number(t.target_amount || 0),
        }))
      : base.monthly_targets;

  return {
    ...base,
    fiscal_years,
    quote_categories,
    monthly_targets,
    monthly_achieved_overrides: (overridesRes.data || []).map((o) => ({
      id: String(o.id),
      year: Number(o.year),
      month: Number(o.month),
      salesperson_name: String(o.salesperson_name || "Hashim"),
      override_amount: Number(o.override_amount || 0),
      reason: String(o.reason || ""),
    })),
    customers: (customersRes.data || []).map((c) => ({
      id: String(c.id),
      name: String(c.name),
      address_location: String(c.address_location || ""),
      payment_terms: c.payment_terms || "30 days",
      is_important: Boolean(c.is_important),
      date_started: c.date_started || null,
      potential_value: Number(c.potential_value || 0),
      notes: String(c.notes || ""),
      drive_url: String(c.drive_url || ""),
      owner_name: String(c.owner_name || "Hashim"),
      is_archived: Boolean(c.is_archived),
      created_at: String(c.created_at || new Date().toISOString()),
    })),
    customer_contacts: (contactsRes.data || []).map((x) => ({
      id: String(x.id),
      customer_id: String(x.customer_id),
      department: String(x.department || ""),
      contact_name: String(x.contact_name),
      designation: String(x.designation || ""),
      phone: String(x.phone || ""),
      whatsapp: String(x.whatsapp || ""),
      email: String(x.email || ""),
      is_primary: Boolean(x.is_primary),
    })),
    customer_consumables: (consumablesRes.data || []).map((x) => ({
      id: String(x.id),
      customer_id: String(x.customer_id),
      item_name: String(x.item_name),
      brand: String(x.brand || ""),
      notes: String(x.notes || ""),
    })),
    customer_machines: (machinesRes.data || []).map((x) => ({
      id: String(x.id),
      customer_id: String(x.customer_id),
      machine_name: String(x.machine_name),
      brand: String(x.brand || ""),
      notes: String(x.notes || ""),
    })),
    customer_monthly_forecasts: (custForecastsRes.data || []).map((x) => ({
      id: String(x.id),
      year: Number(x.year),
      customer_id: String(x.customer_id),
      month: Number(x.month),
      target_amount: Number(x.target_amount || 0),
      forecast_amount: Number(x.forecast_amount || 0),
    })),
    material_forecasts: (materialForecastsRes.data || []).map((x) => ({
      id: String(x.id),
      year: Number(x.year),
      customer_id: String(x.customer_id),
      material_name: String(x.material_name),
      brand: String(x.brand || ""),
      unit: String(x.unit || "kg"),
      quantity: Number(x.quantity || 0),
      start_month: Number(x.start_month),
      end_month: Number(x.end_month),
      notes: String(x.notes || ""),
    })),
    visit_plans: (visitPlansRes.data || []).map((x) => ({
      id: String(x.id),
      year: Number(x.year),
      customer_id: String(x.customer_id),
      planned_date: String(x.planned_date),
      planned_time: String(x.planned_time || ""),
      visit_type: x.visit_type || "Sales",
      purpose: String(x.purpose || ""),
      priority: x.priority || "Normal",
      status: x.status || "Planned",
      owner_name: String(x.owner_name || "Hashim"),
    })),
    daily_visit_reports: (visitReportsRes.data || []).map((x) => ({
      id: String(x.id),
      year: Number(x.year),
      customer_id: String(x.customer_id),
      visit_plan_id: x.visit_plan_id || null,
      visit_date: String(x.visit_date),
      contact_met: String(x.contact_met || ""),
      visit_type: x.visit_type || "Sales",
      gps_lat: x.gps_lat !== null ? Number(x.gps_lat) : null,
      gps_lng: x.gps_lng !== null ? Number(x.gps_lng) : null,
      gps_label: String(x.gps_label || ""),
      discussion: String(x.discussion || ""),
      outcome: String(x.outcome || ""),
      competitor_notes: String(x.competitor_notes || ""),
      next_visit_date: x.next_visit_date || null,
      action_needed: String(x.action_needed || ""),
      action_date: x.action_date || null,
      manager_signed_off: Boolean(x.manager_signed_off),
      signed_off_by: String(x.signed_off_by || ""),
      signed_off_at: x.signed_off_at || null,
      manager_comment: String(x.manager_comment || ""),
      owner_name: String(x.owner_name || "Hashim"),
      created_at: String(x.created_at || new Date().toISOString()),
    })),
    quotes: (quotesRes.data || []).map((x) => ({
      id: String(x.id),
      year: Number(x.year),
      quote_no: String(x.quote_no || ""),
      category: String(x.category || "Consumables"),
      customer_id: String(x.customer_id),
      product_summary: String(x.product_summary || ""),
      value: Number(x.value || 0),
      probability: Number(x.probability ?? 50),
      status: x.status || "Active",
      follow_up_date: x.follow_up_date || null,
      notes: String(x.notes || ""),
      drive_url: String(x.drive_url || ""),
      owner_name: String(x.owner_name || "Hashim"),
      created_at: String(x.created_at || new Date().toISOString()),
    })),
    orders: (ordersRes.data || []).map((x) => ({
      id: String(x.id),
      year: Number(x.year),
      quote_id: x.quote_id || null,
      customer_id: String(x.customer_id),
      item_summary: String(x.item_summary || ""),
      amount: Number(x.amount || 0),
      supplier: String(x.supplier || ""),
      pr_po_no: String(x.pr_po_no || ""),
      expected_delivery_date: x.expected_delivery_date || null,
      delivered: Boolean(x.delivered),
      delivered_date: x.delivered_date || null,
      notes: String(x.notes || ""),
      owner_name: String(x.owner_name || "Hashim"),
      created_at: String(x.created_at || new Date().toISOString()),
    })),
    invoices: (invoicesRes.data || []).map((x) => ({
      id: String(x.id),
      year: Number(x.year),
      order_id: x.order_id || null,
      customer_id: String(x.customer_id),
      invoice_no: String(x.invoice_no || ""),
      invoice_date: String(x.invoice_date),
      amount: Number(x.amount || 0),
      due_date: String(x.due_date),
      follow_up_date: x.follow_up_date || null,
      follow_up_notes: String(x.follow_up_notes || ""),
      owner_name: String(x.owner_name || "Hashim"),
      created_at: String(x.created_at || new Date().toISOString()),
    })),
    payments: (paymentsRes.data || []).map((x) => ({
      id: String(x.id),
      invoice_id: String(x.invoice_id),
      payment_date: String(x.payment_date),
      amount: Number(x.amount || 0),
      method: String(x.method || "Bank Transfer"),
      reference: String(x.reference || ""),
      notes: String(x.notes || ""),
    })),
    lost_orders: (lostOrdersRes.data || []).map((x) => ({
      id: String(x.id),
      year: Number(x.year),
      quote_id: x.quote_id || null,
      customer_id: String(x.customer_id),
      product_summary: String(x.product_summary || ""),
      amount: Number(x.amount || 0),
      lost_reason: String(x.lost_reason || ""),
      lost_date: String(x.lost_date),
      owner_name: String(x.owner_name || "Hashim"),
      created_at: String(x.created_at || new Date().toISOString()),
    })),
    attachments: (attachmentsRes.data || []).map((x) => ({
      id: String(x.id),
      entity_type: String(x.entity_type),
      entity_id: String(x.entity_id),
      file_name: String(x.file_name),
      storage_path: String(x.storage_path || ""),
      external_url: String(x.external_url || ""),
      uploaded_at: String(x.uploaded_at || new Date().toISOString()),
    })),
  };
}

/**
 * Syncs a changed CRMState back to Supabase via safe upserts.
 */
export async function pushCRMStateToSupabase(
  sb: SupabaseClient,
  state: CRMState
): Promise<void> {
  // Parent tables first
  if (state.fiscal_years.length > 0) {
    await sb.from("fiscal_years").upsert(
      state.fiscal_years.map((f) => ({
        year: f.year,
        is_active: f.is_active,
        report_month: f.report_month,
        due_soon_days: f.due_soon_days,
      })),
      { onConflict: "year" }
    );
  }

  if (state.quote_categories.length > 0) {
    await sb.from("quote_categories").upsert(
      state.quote_categories.map((name, idx) => ({
        name,
        sort_order: idx + 1,
        is_active: true,
      })),
      { onConflict: "name" }
    );
  }

  if (state.monthly_targets.length > 0) {
    await sb.from("monthly_targets").upsert(
      state.monthly_targets.map((t) => ({
        year: t.year,
        month: t.month,
        salesperson_name: t.salesperson_name,
        target_amount: t.target_amount,
      })),
      { onConflict: "year,month,salesperson_name" }
    );
  }

  if (state.monthly_achieved_overrides.length > 0) {
    await sb.from("monthly_achieved_overrides").upsert(
      state.monthly_achieved_overrides.map((o) => ({
        year: o.year,
        month: o.month,
        salesperson_name: o.salesperson_name,
        override_amount: o.override_amount,
        reason: o.reason,
      })),
      { onConflict: "year,month,salesperson_name" }
    );
  }

  if (state.customers.length > 0) {
    await sb.from("customers").upsert(
      state.customers.map((c) => ({
        id: c.id,
        name: c.name,
        address_location: c.address_location,
        payment_terms: c.payment_terms,
        is_important: c.is_important,
        date_started: c.date_started,
        potential_value: c.potential_value,
        notes: c.notes,
        drive_url: c.drive_url,
        owner_name: c.owner_name,
        is_archived: c.is_archived,
      }))
    );
  }

  // Child tables
  await Promise.all([
    state.customer_contacts.length > 0
      ? sb.from("customer_contacts").upsert(state.customer_contacts)
      : Promise.resolve(),
    state.customer_consumables.length > 0
      ? sb.from("customer_consumables").upsert(state.customer_consumables)
      : Promise.resolve(),
    state.customer_machines.length > 0
      ? sb.from("customer_machines").upsert(state.customer_machines)
      : Promise.resolve(),
    state.customer_monthly_forecasts.length > 0
      ? sb.from("customer_monthly_forecasts").upsert(
          state.customer_monthly_forecasts.map((f) => ({
            year: f.year,
            customer_id: f.customer_id,
            month: f.month,
            target_amount: f.target_amount,
            forecast_amount: f.forecast_amount,
          })),
          { onConflict: "year,customer_id,month" }
        )
      : Promise.resolve(),
    state.material_forecasts.length > 0
      ? sb.from("material_forecasts").upsert(state.material_forecasts)
      : Promise.resolve(),
    state.visit_plans.length > 0
      ? sb.from("visit_plans").upsert(state.visit_plans)
      : Promise.resolve(),
    state.quotes.length > 0
      ? sb.from("quotes").upsert(state.quotes)
      : Promise.resolve(),
  ]);

  // Dependent tables
  if (state.daily_visit_reports.length > 0) {
    await sb.from("daily_visit_reports").upsert(state.daily_visit_reports);
  }
  if (state.orders.length > 0) {
    await sb.from("orders").upsert(state.orders);
  }
  if (state.invoices.length > 0) {
    await sb.from("invoices").upsert(state.invoices);
  }
  if (state.payments.length > 0) {
    await sb.from("payments").upsert(state.payments);
  }
  if (state.lost_orders.length > 0) {
    await sb.from("lost_orders").upsert(state.lost_orders);
  }
}
