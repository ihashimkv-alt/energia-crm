"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Banknote,
  Download,
  Plus,
  Receipt,
  Trash2,
} from "lucide-react";
import { useCRM, addDaysISO, paymentTermsToDays } from "@/context/CRMContext";
import { getInvoiceStatus } from "@/lib/analytics";
import type { Invoice } from "@/lib/types";
import { formatSAR, todayISO } from "@/lib/utils";
import { exportRowsToExcel } from "@/lib/excel";
import {
  Badge,
  Button,
  CalendarReminderButtons,
  Card,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  StatCard,
  inputCls,
} from "@/components/ui";

export default function PaymentsPage() {
  const {
    state,
    activeYear,
    addInvoice,
    updateInvoice,
    deleteInvoice,
    addPayment,
    deletePayment,
  } = useCRM();

  const fy = state.fiscal_years.find((f) => f.year === activeYear);
  const dueSoonDays = fy?.due_soon_days ?? 7;

  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [createOpen, setCreateOpen] = useState(false);
  const [payTarget, setPayTarget] = useState<Invoice | null>(null);

  const [form, setForm] = useState({
    customer_id: state.customers[0]?.id || "",
    invoice_no: "",
    invoice_date: todayISO(),
    amount: "",
    due_date: addDaysISO(todayISO(), 30),
    follow_up_date: "",
    follow_up_notes: "",
  });

  const [payForm, setPayForm] = useState({
    payment_date: todayISO(),
    amount: "",
    method: "Bank Transfer",
    reference: "",
    notes: "",
  });

  const custMap = useMemo(
    () => new Map(state.customers.map((c) => [c.id, c])),
    [state.customers]
  );

  const enriched = useMemo(() => {
    return state.invoices
      .map((inv) => {
        const info = getInvoiceStatus(inv, state.payments, dueSoonDays);
        const payHistory = state.payments.filter((p) => p.invoice_id === inv.id);
        return { inv, info, payHistory };
      })
      .sort((a, b) => a.inv.due_date.localeCompare(b.inv.due_date));
  }, [state.invoices, state.payments, dueSoonDays]);

  const filtered = useMemo(() => {
    if (statusFilter === "All") return enriched;
    return enriched.filter((x) => x.info.status === statusFilter);
  }, [enriched, statusFilter]);

  const totalOutstanding = enriched.reduce((s, x) => s + x.info.balance, 0);
  const overdueTotal = enriched
    .filter((x) => x.info.status === "Overdue")
    .reduce((s, x) => s + x.info.balance, 0);
  const dueSoonTotal = enriched
    .filter((x) => x.info.status === "Due Soon")
    .reduce((s, x) => s + x.info.balance, 0);
  const collectedTotal = enriched.reduce((s, x) => s + x.info.paid, 0);

  const handleAddInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const cid = form.customer_id || state.customers[0]?.id;
    if (!cid || !form.invoice_no.trim()) return;
    addInvoice({
      year: Number(form.invoice_date.split("-")[0]) || activeYear,
      order_id: null,
      customer_id: cid,
      invoice_no: form.invoice_no.trim(),
      invoice_date: form.invoice_date,
      amount: Number(form.amount) || 0,
      due_date: form.due_date,
      follow_up_date: form.follow_up_date || null,
      follow_up_notes: form.follow_up_notes.trim(),
      owner_name: state.current_user.name,
    });
    setForm({
      ...form,
      invoice_no: "",
      amount: "",
      follow_up_date: "",
      follow_up_notes: "",
    });
    setCreateOpen(false);
  };

  const handleAddPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget || Number(payForm.amount) <= 0) return;
    addPayment({
      invoice_id: payTarget.id,
      payment_date: payForm.payment_date,
      amount: Number(payForm.amount),
      method: payForm.method,
      reference: payForm.reference.trim(),
      notes: payForm.notes.trim(),
    });
    setPayForm({
      payment_date: todayISO(),
      amount: "",
      method: "Bank Transfer",
      reference: "",
      notes: "",
    });
  };

  const handleExport = () => {
    exportRowsToExcel(
      filtered.map(({ inv, info }) => ({
        "Invoice No": inv.invoice_no,
        Customer: custMap.get(inv.customer_id)?.name || "",
        "Invoice Date": inv.invoice_date,
        "Due Date": inv.due_date,
        "Invoice Amount": inv.amount,
        Paid: info.paid,
        Balance: info.balance,
        Status: info.status,
        "Follow-up Date": inv.follow_up_date || "",
        "Follow-up Notes": inv.follow_up_notes,
      })),
      `Energia-Payments-${activeYear}.xlsx`,
      "Payments"
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Invoices & Payment Follow-up Plans"
        subtitle={`Multiple partial payments per invoice • Due Soon alert triggers ${dueSoonDays} days before due date • Invoice Date drives Achieved Sales`}
        actions={
          <>
            {enriched.length > 0 && (
              <Button variant="secondary" onClick={handleExport}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            <Button
              onClick={() => {
                const first = state.customers[0];
                const d = todayISO();
                setForm({
                  customer_id: first?.id || "",
                  invoice_no: "",
                  invoice_date: d,
                  amount: "",
                  due_date: addDaysISO(
                    d,
                    first ? paymentTermsToDays(first.payment_terms) : 30
                  ),
                  follow_up_date: "",
                  follow_up_notes: "",
                });
                setCreateOpen(true);
              }}
              disabled={state.customers.length === 0}
            >
              <Plus className="h-4 w-4" /> New Invoice
            </Button>
          </>
        }
      />

      {state.customers.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" />}
          title="No customers yet"
          description="Add customers first to create invoices, track multiple payments, and receive 7-day payment due alerts."
          action={
            <Link
              href="/customers"
              className="rounded-xl bg-[#17365d] px-4 py-2 text-xs font-semibold text-white"
            >
              Go to Customers
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Total Outstanding"
              value={formatSAR(totalOutstanding)}
              tone="navy"
            />
            <StatCard
              label="Overdue"
              value={formatSAR(overdueTotal)}
              sub={`${enriched.filter((x) => x.info.status === "Overdue").length} invoice(s)`}
              tone={overdueTotal > 0 ? "danger" : "default"}
            />
            <StatCard
              label={`Due in ${dueSoonDays} Days`}
              value={formatSAR(dueSoonTotal)}
              sub={`${enriched.filter((x) => x.info.status === "Due Soon").length} invoice(s)`}
              tone={dueSoonTotal > 0 ? "warning" : "default"}
            />
            <StatCard
              label="Total Collected"
              value={formatSAR(collectedTotal)}
              tone="success"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              ["All", "Overdue", "Due Soon", "Partially Paid", "Upcoming", "Paid"] as const
            ).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  statusFilter === st
                    ? "border-[#17365d] bg-[#17365d] text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <Card className="overflow-hidden">
            <div className="grid-scroll overflow-x-auto">
              <table className="w-full min-w-[960px] text-left text-sm">
                <thead className="bg-[#17365d] text-xs uppercase text-white">
                  <tr>
                    <th className="px-3 py-3">Invoice / Date</th>
                    <th className="px-3 py-3">Customer</th>
                    <th className="px-3 py-3">Due Date</th>
                    <th className="px-3 py-3 text-right">Amount</th>
                    <th className="px-3 py-3 text-right">Paid</th>
                    <th className="px-3 py-3 text-right">Balance</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Follow-up Plan</th>
                    <th className="px-3 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-xs text-slate-400">
                        No invoices match this filter.
                      </td>
                    </tr>
                  ) : (
                    filtered.map(({ inv, info, payHistory }) => {
                      const cname = custMap.get(inv.customer_id)?.name || "Customer";
                      return (
                        <tr key={inv.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5">
                            <div className="text-xs font-bold text-slate-900">
                              {inv.invoice_no || "—"}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Inv: {inv.invoice_date}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-900">
                            {cname}
                          </td>
                          <td className="px-3 py-2.5 text-xs">
                            <div className="font-medium text-slate-800">
                              {inv.due_date}
                            </div>
                            {info.status !== "Paid" && (
                              <div
                                className={`text-[10px] font-semibold ${
                                  info.daysUntilDue < 0
                                    ? "text-rose-600"
                                    : info.daysUntilDue <= dueSoonDays
                                    ? "text-amber-600"
                                    : "text-slate-400"
                                }`}
                              >
                                {info.daysUntilDue < 0
                                  ? `${Math.abs(info.daysUntilDue)}d overdue`
                                  : info.daysUntilDue === 0
                                  ? "Due today"
                                  : `In ${info.daysUntilDue}d`}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right text-xs font-semibold">
                            {formatSAR(inv.amount)}
                          </td>
                          <td className="px-3 py-2.5 text-right text-xs font-semibold text-emerald-700">
                            {formatSAR(info.paid)}
                            {payHistory.length > 0 && (
                              <div className="text-[10px] text-slate-400">
                                {payHistory.length} pmt(s)
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right text-xs font-bold text-slate-900">
                            {formatSAR(info.balance)}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge
                              color={
                                info.status === "Paid"
                                  ? "green"
                                  : info.status === "Overdue"
                                  ? "red"
                                  : info.status === "Due Soon"
                                  ? "amber"
                                  : info.status === "Partially Paid"
                                  ? "purple"
                                  : "blue"
                              }
                            >
                              {info.status}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5 text-xs">
                            <input
                              type="date"
                              value={inv.follow_up_date || ""}
                              onChange={(e) =>
                                updateInvoice(inv.id, {
                                  follow_up_date: e.target.value || null,
                                })
                              }
                              className="mb-1 w-full rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
                            />
                            <input
                              type="text"
                              placeholder="Follow-up note..."
                              value={inv.follow_up_notes}
                              onChange={(e) =>
                                updateInvoice(inv.id, {
                                  follow_up_notes: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-col items-end gap-1.5">
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => {
                                    setPayTarget(inv);
                                    setPayForm({
                                      payment_date: todayISO(),
                                      amount: String(info.balance > 0 ? info.balance : ""),
                                      method: "Bank Transfer",
                                      reference: "",
                                      notes: "",
                                    });
                                  }}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                                >
                                  <Banknote className="h-3.5 w-3.5" /> Payments
                                </button>
                                <button
                                  onClick={() => deleteInvoice(inv.id)}
                                  className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                              {info.status !== "Paid" && (
                                <CalendarReminderButtons
                                  compact
                                  title={`Payment Follow-up: ${cname} (${inv.invoice_no})`}
                                  dateISO={inv.follow_up_date || inv.due_date}
                                  details={`Balance due: ${formatSAR(info.balance)}\n${inv.follow_up_notes}`}
                                />
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* New Invoice Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Invoice"
      >
        <form onSubmit={handleAddInvoice} className="space-y-3.5">
          <Field label="Customer" required>
            <select
              value={form.customer_id}
              onChange={(e) => {
                const cust = custMap.get(e.target.value);
                const days = cust ? paymentTermsToDays(cust.payment_terms) : 30;
                setForm({
                  ...form,
                  customer_id: e.target.value,
                  due_date: addDaysISO(form.invoice_date, days),
                });
              }}
              className={inputCls}
            >
              {state.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.payment_terms})
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Invoice No." required>
              <input
                type="text"
                required
                placeholder="INV-2027-001"
                value={form.invoice_no}
                onChange={(e) => setForm({ ...form, invoice_no: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Amount (SAR)" required>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Invoice Date" hint="Drives Achieved Sales" required>
              <input
                type="date"
                required
                value={form.invoice_date}
                onChange={(e) => {
                  const cust = custMap.get(form.customer_id);
                  const days = cust ? paymentTermsToDays(cust.payment_terms) : 30;
                  setForm({
                    ...form,
                    invoice_date: e.target.value,
                    due_date: addDaysISO(e.target.value, days),
                  });
                }}
                className={inputCls}
              />
            </Field>
            <Field label="Due Date" required>
              <input
                type="date"
                required
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Follow-up Date">
              <input
                type="date"
                value={form.follow_up_date}
                onChange={(e) =>
                  setForm({ ...form, follow_up_date: e.target.value })
                }
                className={inputCls}
              />
            </Field>
            <Field label="Follow-up Note">
              <input
                type="text"
                value={form.follow_up_notes}
                onChange={(e) =>
                  setForm({ ...form, follow_up_notes: e.target.value })
                }
                className={inputCls}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Invoice</Button>
          </div>
        </form>
      </Modal>

      {/* Multiple Partial Payments Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Payments — ${payTarget?.invoice_no || ""}`}
      >
        {payTarget && (() => {
          const info = getInvoiceStatus(payTarget, state.payments, dueSoonDays);
          const history = state.payments.filter(
            (p) => p.invoice_id === payTarget.id
          );
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs">
                <div>
                  <div className="text-slate-500">Invoice</div>
                  <div className="font-bold text-slate-900">
                    {formatSAR(payTarget.amount)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Paid</div>
                  <div className="font-bold text-emerald-700">
                    {formatSAR(info.paid)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Balance</div>
                  <div className="font-bold text-rose-700">
                    {formatSAR(info.balance)}
                  </div>
                </div>
              </div>

              {info.balance > 0 && (
                <form
                  onSubmit={handleAddPayment}
                  className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3"
                >
                  <div className="text-xs font-bold text-emerald-900">
                    Record Partial / Full Payment
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <Field label="Payment Date" required>
                      <input
                        type="date"
                        required
                        value={payForm.payment_date}
                        onChange={(e) =>
                          setPayForm({ ...payForm, payment_date: e.target.value })
                        }
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Amount (SAR)" required>
                      <input
                        type="number"
                        required
                        min="0.01"
                        step="any"
                        value={payForm.amount}
                        onChange={(e) =>
                          setPayForm({ ...payForm, amount: e.target.value })
                        }
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Method">
                      <select
                        value={payForm.method}
                        onChange={(e) =>
                          setPayForm({ ...payForm, method: e.target.value })
                        }
                        className={inputCls}
                      >
                        <option>Bank Transfer</option>
                        <option>Cheque</option>
                        <option>Cash</option>
                        <option>Card</option>
                      </select>
                    </Field>
                    <Field label="Reference No.">
                      <input
                        type="text"
                        placeholder="TXN / Cheque no."
                        value={payForm.reference}
                        onChange={(e) =>
                          setPayForm({ ...payForm, reference: e.target.value })
                        }
                        className={inputCls}
                      />
                    </Field>
                  </div>
                  <Button type="submit" variant="success" size="sm" className="w-full">
                    <Plus className="h-4 w-4" /> Add Payment
                  </Button>
                </form>
              )}

              <div>
                <h4 className="mb-2 text-xs font-bold text-slate-700">
                  Payment History ({history.length})
                </h4>
                {history.length === 0 ? (
                  <p className="py-3 text-center text-xs text-slate-400">
                    No payments recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {history.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            {formatSAR(p.amount)} • {p.method}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {p.payment_date}
                            {p.reference ? ` • Ref: ${p.reference}` : ""}
                          </div>
                        </div>
                        <button
                          onClick={() => deletePayment(p.id)}
                          className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
