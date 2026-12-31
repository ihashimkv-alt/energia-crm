"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  CRMState,
  Customer,
  CustomerConsumable,
  CustomerContact,
  CustomerMachine,
  DailyVisitReport,
  Invoice,
  LostOrder,
  MaterialForecast,
  Order,
  Payment,
  Quote,
  VisitPlan,
} from "@/lib/types";
import { createInitialCRMState } from "@/lib/seed";
import { computeNotifications } from "@/lib/analytics";
import {
  addDaysISO,
  getYearFromISO,
  paymentTermsToDays,
  todayISO,
  uid,
} from "@/lib/utils";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  loadCRMStateFromSupabase,
  pushCRMStateToSupabase,
} from "@/lib/supabase/sync";
import { AuthGate } from "@/components/AuthGate";

const STORAGE_KEY = "energia_crm_state_v1";

interface CRMContextValue {
  state: CRMState;
  activeYear: number;
  setActiveYear: (y: number) => void;
  hydrated: boolean;
  cloudConnected: boolean;
  syncStatus: "idle" | "syncing" | "synced" | "error";
  syncNow: () => Promise<void>;
  signOut: () => Promise<void>;
  notifications: ReturnType<typeof computeNotifications>;
  unreadCount: number;
  markNotificationsRead: () => void;

  // Years & Targets
  addFiscalYear: (year: number) => void;
  updateYearSettings: (
    year: number,
    patch: { report_month?: number; due_soon_days?: number }
  ) => void;
  setMonthlyTarget: (year: number, month: number, amount: number) => void;
  applyTargetToAllMonths: (year: number, amount: number) => void;
  setMonthlyAchievedOverride: (
    year: number,
    month: number,
    amount: number | null,
    reason?: string
  ) => void;
  addQuoteCategory: (name: string) => void;

  // Customers & Mapping
  addCustomer: (
    input: Omit<Customer, "id" | "created_at" | "is_archived"> & {
      primary_contact?: {
        contact_name: string;
        department?: string;
        designation?: string;
        phone?: string;
        whatsapp?: string;
        email?: string;
      };
    }
  ) => Customer;
  bulkImportCustomers: (
    rows: {
      name: string;
      address_location?: string;
      payment_terms?: Customer["payment_terms"];
      is_important?: boolean;
      date_started?: string | null;
      potential_value?: number;
      notes?: string;
      contact_name?: string;
      phone?: string;
      email?: string;
    }[]
  ) => { added: number; skipped: number };
  updateCustomer: (id: string, patch: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;

  addContact: (input: Omit<CustomerContact, "id">) => void;
  updateContact: (id: string, patch: Partial<CustomerContact>) => void;
  deleteContact: (id: string) => void;

  addConsumable: (input: Omit<CustomerConsumable, "id">) => void;
  deleteConsumable: (id: string) => void;

  addMachine: (input: Omit<CustomerMachine, "id">) => void;
  deleteMachine: (id: string) => void;

  // Customer Monthly Target / Forecast
  setCustomerMonthlyPlan: (
    year: number,
    customerId: string,
    month: number,
    patch: { target_amount?: number; forecast_amount?: number }
  ) => void;
  fillCustomerMonthlyEvenly: (
    year: number,
    customerId: string,
    field: "target_amount" | "forecast_amount",
    annualTotal: number
  ) => void;

  // Material Forecast (total split across range)
  addMaterialForecast: (input: Omit<MaterialForecast, "id">) => void;
  updateMaterialForecast: (id: string, patch: Partial<MaterialForecast>) => void;
  deleteMaterialForecast: (id: string) => void;

  // Visit Plans & Daily Visit Reports
  addVisitPlan: (input: Omit<VisitPlan, "id">) => VisitPlan;
  updateVisitPlan: (id: string, patch: Partial<VisitPlan>) => void;
  deleteVisitPlan: (id: string) => void;

  addVisitReport: (
    input: Omit<DailyVisitReport, "id" | "created_at">
  ) => DailyVisitReport;
  updateVisitReport: (id: string, patch: Partial<DailyVisitReport>) => void;
  deleteVisitReport: (id: string) => void;
  signOffVisitReport: (id: string, managerName: string, comment: string) => void;

  // Quotes, Orders, Invoices, Payments, Lost Orders
  addQuote: (input: Omit<Quote, "id" | "created_at">) => Quote;
  updateQuote: (id: string, patch: Partial<Quote>) => void;
  deleteQuote: (id: string) => void;
  convertQuoteToOrder: (
    quoteId: string,
    details: { supplier: string; pr_po_no: string; expected_delivery_date: string | null }
  ) => Order | null;
  markQuoteLost: (quoteId: string, reason: string) => void;

  addOrder: (input: Omit<Order, "id" | "created_at">) => Order;
  updateOrder: (id: string, patch: Partial<Order>) => void;
  deleteOrder: (id: string) => void;

  addInvoice: (input: Omit<Invoice, "id" | "created_at">) => Invoice;
  updateInvoice: (id: string, patch: Partial<Invoice>) => void;
  deleteInvoice: (id: string) => void;

  addPayment: (input: Omit<Payment, "id">) => Payment;
  deletePayment: (id: string) => void;

  addLostOrder: (input: Omit<LostOrder, "id" | "created_at">) => void;
  deleteLostOrder: (id: string) => void;

  // Backup / Reset
  exportBackupJSON: () => string;
  importBackupJSON: (json: string) => boolean;
  resetAllData: () => void;
}

const CRMContext = createContext<CRMContextValue | null>(null);

export function CRMProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CRMState>(() => createInitialCRMState());
  const [activeYear, setActiveYear] = useState<number>(2027);
  const [hydrated, setHydrated] = useState(false);
  const [authChecked, setAuthChecked] = useState(!isSupabaseConfigured());
  const [isAuthed, setIsAuthed] = useState(!isSupabaseConfigured());
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"idle" | "syncing" | "synced" | "error">("idle");
  const [lastReadKey, setLastReadKey] = useState("");
  const cloudConfigured = isSupabaseConfigured();

  // Hydrate from localStorage (or Supabase if configured)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CRMState>;
        const base = createInitialCRMState();
        const merged: CRMState = {
          ...base,
          ...parsed,
          fiscal_years:
            parsed.fiscal_years && parsed.fiscal_years.length > 0
              ? parsed.fiscal_years
              : base.fiscal_years,
          monthly_targets:
            parsed.monthly_targets && parsed.monthly_targets.length > 0
              ? parsed.monthly_targets
              : base.monthly_targets,
          quote_categories:
            parsed.quote_categories && parsed.quote_categories.length > 0
              ? parsed.quote_categories
              : base.quote_categories,
        };
        setState(merged);
        const active = merged.fiscal_years.find((f) => f.is_active);
        if (active) setActiveYear(active.year);
      }
    } catch {
      // ignore corrupted storage
    } finally {
      setHydrated(true);
    }
  }, []);

  // Optional Supabase session check & initial cloud load when env vars exist
  const fetchCloudState = useCallback(async () => {
    if (!cloudConfigured) return;
    try {
      const sb = createClient();
      const { data } = await sb.auth.getUser();
      if (!data?.user) {
        setIsAuthed(false);
        setAuthChecked(true);
        return;
      }
      setIsAuthed(true);
      setAuthChecked(true);
      setSyncStatus("syncing");
      const remote = await loadCRMStateFromSupabase(sb);
      setState({
        ...remote,
        current_user: {
          name:
            (data.user.user_metadata?.full_name as string) ||
            data.user.email?.split("@")[0] ||
            "Hashim",
          email: data.user.email || "",
          role: "admin",
        },
      });
      const active = remote.fiscal_years.find((f) => f.is_active);
      if (active) setActiveYear(active.year);
      setCloudLoaded(true);
      setSyncStatus("synced");
    } catch {
      setSyncStatus("error");
      setAuthChecked(true);
    }
  }, [cloudConfigured]);

  useEffect(() => {
    if (!cloudConfigured) return;
    fetchCloudState();
  }, [cloudConfigured, fetchCloudState]);

  const syncNow = useCallback(async () => {
    if (!cloudConfigured || !isAuthed) return;
    try {
      setSyncStatus("syncing");
      const sb = createClient();
      await pushCRMStateToSupabase(sb, state);
      setSyncStatus("synced");
    } catch {
      setSyncStatus("error");
    }
  }, [cloudConfigured, isAuthed, state]);

  const signOut = useCallback(async () => {
    if (!cloudConfigured) return;
    const sb = createClient();
    await sb.auth.signOut();
    setIsAuthed(false);
    setCloudLoaded(false);
  }, [cloudConfigured]);

  // Debounced auto-sync to Supabase after cloud state has loaded
  useEffect(() => {
    if (!cloudConfigured || !isAuthed || !cloudLoaded || !hydrated) return;
    const timer = setTimeout(() => {
      syncNow();
    }, 1200);
    return () => clearTimeout(timer);
  }, [state, cloudConfigured, isAuthed, cloudLoaded, hydrated, syncNow]);

  // Persist locally on every update
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage quota
    }
  }, [state, hydrated]);

  const notifications = useMemo(
    () => computeNotifications(state, activeYear),
    [state, activeYear]
  );

  const notifSignature = useMemo(
    () => notifications.map((n) => n.id).join("|"),
    [notifications]
  );

  const unreadCount =
    lastReadKey === notifSignature ? 0 : notifications.length;

  const markNotificationsRead = useCallback(() => {
    setLastReadKey(notifSignature);
  }, [notifSignature]);

  // ---------- YEARS & TARGETS ----------
  const addFiscalYear = useCallback((year: number) => {
    setState((prev) => {
      if (prev.fiscal_years.some((f) => f.year === year)) return prev;
      const newTargets = Array.from({ length: 12 }, (_, i) => ({
        id: uid(),
        year,
        month: i + 1,
        salesperson_name: prev.current_user.name || "Hashim",
        target_amount: 1000000,
      }));
      return {
        ...prev,
        fiscal_years: [
          ...prev.fiscal_years,
          { year, is_active: false, report_month: 1, due_soon_days: 7 },
        ].sort((a, b) => a.year - b.year),
        monthly_targets: [...prev.monthly_targets, ...newTargets],
      };
    });
    setActiveYear(year);
  }, []);

  const updateYearSettings = useCallback(
    (year: number, patch: { report_month?: number; due_soon_days?: number }) => {
      setState((prev) => ({
        ...prev,
        fiscal_years: prev.fiscal_years.map((f) =>
          f.year === year ? { ...f, ...patch } : f
        ),
      }));
    },
    []
  );

  const setMonthlyTarget = useCallback(
    (year: number, month: number, amount: number) => {
      setState((prev) => {
        const exists = prev.monthly_targets.find(
          (t) => t.year === year && t.month === month
        );
        if (exists) {
          return {
            ...prev,
            monthly_targets: prev.monthly_targets.map((t) =>
              t.id === exists.id ? { ...t, target_amount: amount } : t
            ),
          };
        }
        return {
          ...prev,
          monthly_targets: [
            ...prev.monthly_targets,
            {
              id: uid(),
              year,
              month,
              salesperson_name: prev.current_user.name || "Hashim",
              target_amount: amount,
            },
          ],
        };
      });
    },
    []
  );

  const applyTargetToAllMonths = useCallback((year: number, amount: number) => {
    setState((prev) => {
      const others = prev.monthly_targets.filter((t) => t.year !== year);
      const updated = Array.from({ length: 12 }, (_, i) => ({
        id: uid(),
        year,
        month: i + 1,
        salesperson_name: prev.current_user.name || "Hashim",
        target_amount: amount,
      }));
      return { ...prev, monthly_targets: [...others, ...updated] };
    });
  }, []);

  const setMonthlyAchievedOverride = useCallback(
    (year: number, month: number, amount: number | null, reason = "") => {
      setState((prev) => {
        const filtered = prev.monthly_achieved_overrides.filter(
          (o) => !(o.year === year && o.month === month)
        );
        if (amount === null) {
          return { ...prev, monthly_achieved_overrides: filtered };
        }
        return {
          ...prev,
          monthly_achieved_overrides: [
            ...filtered,
            {
              id: uid(),
              year,
              month,
              salesperson_name: prev.current_user.name || "Hashim",
              override_amount: amount,
              reason,
            },
          ],
        };
      });
    },
    []
  );

  const addQuoteCategory = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setState((prev) =>
      prev.quote_categories.includes(clean)
        ? prev
        : { ...prev, quote_categories: [...prev.quote_categories, clean] }
    );
  }, []);

  // ---------- CUSTOMERS & MAPPING ----------
  const addCustomer: CRMContextValue["addCustomer"] = useCallback((input) => {
    const { primary_contact, ...rest } = input;
    const customer: Customer = {
      ...rest,
      id: uid(),
      is_archived: false,
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      customers: [...prev.customers, customer],
      customer_contacts:
        primary_contact && primary_contact.contact_name.trim()
          ? [
              ...prev.customer_contacts,
              {
                id: uid(),
                customer_id: customer.id,
                department: primary_contact.department || "",
                contact_name: primary_contact.contact_name.trim(),
                designation: primary_contact.designation || "",
                phone: primary_contact.phone || "",
                whatsapp: primary_contact.whatsapp || "",
                email: primary_contact.email || "",
                is_primary: true,
              },
            ]
          : prev.customer_contacts,
    }));
    return customer;
  }, []);

  const bulkImportCustomers: CRMContextValue["bulkImportCustomers"] =
    useCallback((rows) => {
      let added = 0;
      let skipped = 0;
      setState((prev) => {
        const existingNames = new Set(
          prev.customers.map((c) => c.name.trim().toLowerCase())
        );
        const newCustomers: Customer[] = [];
        const newContacts: CustomerContact[] = [];
        for (const r of rows) {
          const cleanName = r.name.trim();
          if (!cleanName) {
            skipped++;
            continue;
          }
          const key = cleanName.toLowerCase();
          if (existingNames.has(key)) {
            skipped++;
            continue;
          }
          existingNames.add(key);
          const id = uid();
          newCustomers.push({
            id,
            name: cleanName,
            address_location: r.address_location || "",
            payment_terms: r.payment_terms || "30 days",
            is_important: Boolean(r.is_important),
            date_started: r.date_started || null,
            potential_value: Number(r.potential_value || 0),
            notes: r.notes || "",
            drive_url: "",
            owner_name: prev.current_user.name || "Hashim",
            is_archived: false,
            created_at: new Date().toISOString(),
          });
          if (r.contact_name && r.contact_name.trim()) {
            newContacts.push({
              id: uid(),
              customer_id: id,
              department: "",
              contact_name: r.contact_name.trim(),
              designation: "",
              phone: r.phone || "",
              whatsapp: r.phone || "",
              email: r.email || "",
              is_primary: true,
            });
          }
          added++;
        }
        return {
          ...prev,
          customers: [...prev.customers, ...newCustomers],
          customer_contacts: [...prev.customer_contacts, ...newContacts],
        };
      });
      return { added, skipped };
    }, []);

  const updateCustomer = useCallback((id: string, patch: Partial<Customer>) => {
    setState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }, []);

  const deleteCustomer = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customers: prev.customers.filter((c) => c.id !== id),
      customer_contacts: prev.customer_contacts.filter((x) => x.customer_id !== id),
      customer_consumables: prev.customer_consumables.filter((x) => x.customer_id !== id),
      customer_machines: prev.customer_machines.filter((x) => x.customer_id !== id),
      customer_monthly_forecasts: prev.customer_monthly_forecasts.filter((x) => x.customer_id !== id),
      material_forecasts: prev.material_forecasts.filter((x) => x.customer_id !== id),
      visit_plans: prev.visit_plans.filter((x) => x.customer_id !== id),
      daily_visit_reports: prev.daily_visit_reports.filter((x) => x.customer_id !== id),
      quotes: prev.quotes.filter((x) => x.customer_id !== id),
      orders: prev.orders.filter((x) => x.customer_id !== id),
      invoices: prev.invoices.filter((x) => x.customer_id !== id),
      lost_orders: prev.lost_orders.filter((x) => x.customer_id !== id),
    }));
  }, []);

  const addContact = useCallback((input: Omit<CustomerContact, "id">) => {
    setState((prev) => ({
      ...prev,
      customer_contacts: [...prev.customer_contacts, { ...input, id: uid() }],
    }));
  }, []);

  const updateContact = useCallback(
    (id: string, patch: Partial<CustomerContact>) => {
      setState((prev) => ({
        ...prev,
        customer_contacts: prev.customer_contacts.map((c) =>
          c.id === id ? { ...c, ...patch } : c
        ),
      }));
    },
    []
  );

  const deleteContact = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customer_contacts: prev.customer_contacts.filter((c) => c.id !== id),
    }));
  }, []);

  const addConsumable = useCallback((input: Omit<CustomerConsumable, "id">) => {
    setState((prev) => ({
      ...prev,
      customer_consumables: [...prev.customer_consumables, { ...input, id: uid() }],
    }));
  }, []);

  const deleteConsumable = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customer_consumables: prev.customer_consumables.filter((c) => c.id !== id),
    }));
  }, []);

  const addMachine = useCallback((input: Omit<CustomerMachine, "id">) => {
    setState((prev) => ({
      ...prev,
      customer_machines: [...prev.customer_machines, { ...input, id: uid() }],
    }));
  }, []);

  const deleteMachine = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customer_machines: prev.customer_machines.filter((m) => m.id !== id),
    }));
  }, []);

  // ---------- CUSTOMER MONTHLY TARGET & FORECAST ----------
  const setCustomerMonthlyPlan = useCallback(
    (
      year: number,
      customerId: string,
      month: number,
      patch: { target_amount?: number; forecast_amount?: number }
    ) => {
      setState((prev) => {
        const existing = prev.customer_monthly_forecasts.find(
          (f) => f.year === year && f.customer_id === customerId && f.month === month
        );
        if (existing) {
          return {
            ...prev,
            customer_monthly_forecasts: prev.customer_monthly_forecasts.map((f) =>
              f.id === existing.id ? { ...f, ...patch } : f
            ),
          };
        }
        return {
          ...prev,
          customer_monthly_forecasts: [
            ...prev.customer_monthly_forecasts,
            {
              id: uid(),
              year,
              customer_id: customerId,
              month,
              target_amount: patch.target_amount ?? 0,
              forecast_amount: patch.forecast_amount ?? 0,
            },
          ],
        };
      });
    },
    []
  );

  const fillCustomerMonthlyEvenly = useCallback(
    (
      year: number,
      customerId: string,
      field: "target_amount" | "forecast_amount",
      annualTotal: number
    ) => {
      const perMonth = Math.round((annualTotal / 12) * 100) / 100;
      setState((prev) => {
        const list = [...prev.customer_monthly_forecasts];
        for (let m = 1; m <= 12; m++) {
          const idx = list.findIndex(
            (f) => f.year === year && f.customer_id === customerId && f.month === m
          );
          if (idx >= 0) {
            list[idx] = { ...list[idx], [field]: perMonth };
          } else {
            list.push({
              id: uid(),
              year,
              customer_id: customerId,
              month: m,
              target_amount: field === "target_amount" ? perMonth : 0,
              forecast_amount: field === "forecast_amount" ? perMonth : 0,
            });
          }
        }
        return { ...prev, customer_monthly_forecasts: list };
      });
    },
    []
  );

  // ---------- MATERIAL FORECAST ----------
  const addMaterialForecast = useCallback((input: Omit<MaterialForecast, "id">) => {
    setState((prev) => ({
      ...prev,
      material_forecasts: [...prev.material_forecasts, { ...input, id: uid() }],
    }));
  }, []);

  const updateMaterialForecast = useCallback(
    (id: string, patch: Partial<MaterialForecast>) => {
      setState((prev) => ({
        ...prev,
        material_forecasts: prev.material_forecasts.map((m) =>
          m.id === id ? { ...m, ...patch } : m
        ),
      }));
    },
    []
  );

  const deleteMaterialForecast = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      material_forecasts: prev.material_forecasts.filter((m) => m.id !== id),
    }));
  }, []);

  // ---------- VISIT PLANS & REPORTS ----------
  const addVisitPlan = useCallback((input: Omit<VisitPlan, "id">) => {
    const vp: VisitPlan = { ...input, id: uid() };
    setState((prev) => ({ ...prev, visit_plans: [vp, ...prev.visit_plans] }));
    return vp;
  }, []);

  const updateVisitPlan = useCallback((id: string, patch: Partial<VisitPlan>) => {
    setState((prev) => ({
      ...prev,
      visit_plans: prev.visit_plans.map((v) =>
        v.id === id ? { ...v, ...patch } : v
      ),
    }));
  }, []);

  const deleteVisitPlan = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      visit_plans: prev.visit_plans.filter((v) => v.id !== id),
    }));
  }, []);

  const addVisitReport = useCallback(
    (input: Omit<DailyVisitReport, "id" | "created_at">) => {
      const r: DailyVisitReport = {
        ...input,
        id: uid(),
        created_at: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        daily_visit_reports: [r, ...prev.daily_visit_reports],
        visit_plans: input.visit_plan_id
          ? prev.visit_plans.map((vp) =>
              vp.id === input.visit_plan_id ? { ...vp, status: "Completed" } : vp
            )
          : prev.visit_plans,
      }));
      return r;
    },
    []
  );

  const updateVisitReport = useCallback(
    (id: string, patch: Partial<DailyVisitReport>) => {
      setState((prev) => ({
        ...prev,
        daily_visit_reports: prev.daily_visit_reports.map((r) =>
          r.id === id ? { ...r, ...patch } : r
        ),
      }));
    },
    []
  );

  const deleteVisitReport = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      daily_visit_reports: prev.daily_visit_reports.filter((r) => r.id !== id),
    }));
  }, []);

  const signOffVisitReport = useCallback(
    (id: string, managerName: string, comment: string) => {
      setState((prev) => ({
        ...prev,
        daily_visit_reports: prev.daily_visit_reports.map((r) =>
          r.id === id
            ? {
                ...r,
                manager_signed_off: true,
                signed_off_by: managerName,
                signed_off_at: new Date().toISOString(),
                manager_comment: comment,
              }
            : r
        ),
      }));
    },
    []
  );

  // ---------- QUOTES, ORDERS, INVOICES, PAYMENTS, LOST ORDERS ----------
  const addQuote = useCallback((input: Omit<Quote, "id" | "created_at">) => {
    const q: Quote = { ...input, id: uid(), created_at: new Date().toISOString() };
    setState((prev) => ({ ...prev, quotes: [q, ...prev.quotes] }));
    return q;
  }, []);

  const updateQuote = useCallback((id: string, patch: Partial<Quote>) => {
    setState((prev) => ({
      ...prev,
      quotes: prev.quotes.map((q) => (q.id === id ? { ...q, ...patch } : q)),
    }));
  }, []);

  const deleteQuote = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      quotes: prev.quotes.filter((q) => q.id !== id),
    }));
  }, []);

  const convertQuoteToOrder: CRMContextValue["convertQuoteToOrder"] =
    useCallback(
      (quoteId, details) => {
        const quote = state.quotes.find((q) => q.id === quoteId);
        if (!quote) return null;
        const ord: Order = {
          id: uid(),
          year: quote.year,
          quote_id: quote.id,
          customer_id: quote.customer_id,
          item_summary: quote.product_summary,
          amount: quote.value,
          supplier: details.supplier,
          pr_po_no: details.pr_po_no,
          expected_delivery_date: details.expected_delivery_date,
          delivered: false,
          delivered_date: null,
          notes: quote.notes,
          owner_name: quote.owner_name,
          created_at: new Date().toISOString(),
        };
        setState((prev) => ({
          ...prev,
          quotes: prev.quotes.map((q) =>
            q.id === quoteId ? { ...q, status: "Won" } : q
          ),
          orders: [ord, ...prev.orders],
        }));
        return ord;
      },
      [state.quotes]
    );

  const markQuoteLost = useCallback(
    (quoteId: string, reason: string) => {
      const quote = state.quotes.find((q) => q.id === quoteId);
      if (!quote) return;
      const lost: LostOrder = {
        id: uid(),
        year: quote.year,
        quote_id: quote.id,
        customer_id: quote.customer_id,
        product_summary: quote.product_summary,
        amount: quote.value,
        lost_reason: reason,
        lost_date: todayISO(),
        owner_name: quote.owner_name,
        created_at: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        quotes: prev.quotes.map((q) =>
          q.id === quoteId ? { ...q, status: "Lost" } : q
        ),
        lost_orders: [lost, ...prev.lost_orders],
      }));
    },
    [state.quotes]
  );

  const addOrder = useCallback((input: Omit<Order, "id" | "created_at">) => {
    const o: Order = { ...input, id: uid(), created_at: new Date().toISOString() };
    setState((prev) => ({ ...prev, orders: [o, ...prev.orders] }));
    return o;
  }, []);

  const updateOrder = useCallback((id: string, patch: Partial<Order>) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    }));
  }, []);

  const deleteOrder = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.filter((o) => o.id !== id),
    }));
  }, []);

  const addInvoice = useCallback((input: Omit<Invoice, "id" | "created_at">) => {
    const inv: Invoice = {
      ...input,
      year: input.year || getYearFromISO(input.invoice_date),
      id: uid(),
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, invoices: [inv, ...prev.invoices] }));
    return inv;
  }, []);

  const updateInvoice = useCallback((id: string, patch: Partial<Invoice>) => {
    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));
  }, []);

  const deleteInvoice = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.filter((i) => i.id !== id),
      payments: prev.payments.filter((p) => p.invoice_id !== id),
    }));
  }, []);

  const addPayment = useCallback((input: Omit<Payment, "id">) => {
    const p: Payment = { ...input, id: uid() };
    setState((prev) => ({ ...prev, payments: [p, ...prev.payments] }));
    return p;
  }, []);

  const deletePayment = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      payments: prev.payments.filter((p) => p.id !== id),
    }));
  }, []);

  const addLostOrder = useCallback(
    (input: Omit<LostOrder, "id" | "created_at">) => {
      const l: LostOrder = {
        ...input,
        id: uid(),
        created_at: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, lost_orders: [l, ...prev.lost_orders] }));
    },
    []
  );

  const deleteLostOrder = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      lost_orders: prev.lost_orders.filter((l) => l.id !== id),
    }));
  }, []);

  const exportBackupJSON = useCallback(
    () => JSON.stringify(state, null, 2),
    [state]
  );

  const importBackupJSON = useCallback((json: string): boolean => {
    try {
      const parsed = JSON.parse(json) as CRMState;
      if (!parsed || !Array.isArray(parsed.customers)) return false;
      setState(parsed);
      return true;
    } catch {
      return false;
    }
  }, []);

  const resetAllData = useCallback(() => {
    setState(createInitialCRMState());
    setActiveYear(2027);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const value: CRMContextValue = {
    state,
    activeYear,
    setActiveYear,
    hydrated,
    cloudConnected: cloudConfigured,
    syncStatus,
    syncNow,
    signOut,
    notifications,
    unreadCount,
    markNotificationsRead,
    addFiscalYear,
    updateYearSettings,
    setMonthlyTarget,
    applyTargetToAllMonths,
    setMonthlyAchievedOverride,
    addQuoteCategory,
    addCustomer,
    bulkImportCustomers,
    updateCustomer,
    deleteCustomer,
    addContact,
    updateContact,
    deleteContact,
    addConsumable,
    deleteConsumable,
    addMachine,
    deleteMachine,
    setCustomerMonthlyPlan,
    fillCustomerMonthlyEvenly,
    addMaterialForecast,
    updateMaterialForecast,
    deleteMaterialForecast,
    addVisitPlan,
    updateVisitPlan,
    deleteVisitPlan,
    addVisitReport,
    updateVisitReport,
    deleteVisitReport,
    signOffVisitReport,
    addQuote,
    updateQuote,
    deleteQuote,
    convertQuoteToOrder,
    markQuoteLost,
    addOrder,
    updateOrder,
    deleteOrder,
    addInvoice,
    updateInvoice,
    deleteInvoice,
    addPayment,
    deletePayment,
    addLostOrder,
    deleteLostOrder,
    exportBackupJSON,
    importBackupJSON,
    resetAllData,
  };

  if (cloudConfigured && !authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f7fb] text-sm font-medium text-slate-500">
        Connecting to Energia Cloud...
      </div>
    );
  }

  if (cloudConfigured && !isAuthed) {
    return <AuthGate onAuthenticated={() => fetchCloudState()} />;
  }

  return <CRMContext.Provider value={value}>{children}</CRMContext.Provider>;
}

export function useCRM(): CRMContextValue {
  const ctx = useContext(CRMContext);
  if (!ctx) throw new Error("useCRM must be used within CRMProvider");
  return ctx;
}

export { addDaysISO, paymentTermsToDays };
