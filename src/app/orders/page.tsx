"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  PackageCheck,
  Plus,
  Receipt,
  Trash2,
} from "lucide-react";
import { useCRM, addDaysISO, paymentTermsToDays } from "@/context/CRMContext";
import { getOrderInvoicedAmount, getOrderStatus } from "@/lib/analytics";
import type { Order } from "@/lib/types";
import { formatSAR, todayISO } from "@/lib/utils";
import { exportRowsToExcel } from "@/lib/excel";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  StatCard,
  inputCls,
} from "@/components/ui";

export default function OrdersPage() {
  const {
    state,
    activeYear,
    addOrder,
    updateOrder,
    deleteOrder,
    addInvoice,
  } = useCRM();

  const [createOpen, setCreateOpen] = useState(false);
  const [invTarget, setInvTarget] = useState<Order | null>(null);
  const [form, setForm] = useState({
    customer_id: state.customers[0]?.id || "",
    item_summary: "",
    amount: "",
    supplier: "",
    pr_po_no: "",
    expected_delivery_date: "",
    notes: "",
  });
  const [invForm, setInvForm] = useState({
    invoice_no: "",
    invoice_date: todayISO(),
    amount: "",
    due_date: todayISO(),
  });

  const custMap = useMemo(
    () => new Map(state.customers.map((c) => [c.id, c])),
    [state.customers]
  );

  const yearOrders = useMemo(
    () => state.orders.filter((o) => o.year === activeYear),
    [state.orders, activeYear]
  );

  const pendingVal = yearOrders
    .filter((o) => !o.delivered)
    .reduce((s, o) => s + Number(o.amount || 0), 0);
  const pastDueCount = yearOrders.filter(
    (o) => getOrderStatus(o) === "Past expected date"
  ).length;
  const totalInvoiced = yearOrders.reduce(
    (s, o) => s + getOrderInvoicedAmount(o.id, state.invoices),
    0
  );

  const openInvoiceModal = (order: Order) => {
    const cust = custMap.get(order.customer_id);
    const invDate = todayISO();
    const dueDays = cust ? paymentTermsToDays(cust.payment_terms) : 30;
    const invoicedSoFar = getOrderInvoicedAmount(order.id, state.invoices);
    const remaining = Math.max(0, order.amount - invoicedSoFar);
    setInvTarget(order);
    setInvForm({
      invoice_no: "",
      invoice_date: invDate,
      amount: String(remaining || order.amount),
      due_date: addDaysISO(invDate, dueDays),
    });
  };

  const handleSaveOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const cid = form.customer_id || state.customers[0]?.id;
    if (!cid || !form.item_summary.trim()) return;
    addOrder({
      year: activeYear,
      quote_id: null,
      customer_id: cid,
      item_summary: form.item_summary.trim(),
      amount: Number(form.amount) || 0,
      supplier: form.supplier.trim(),
      pr_po_no: form.pr_po_no.trim(),
      expected_delivery_date: form.expected_delivery_date || null,
      delivered: false,
      delivered_date: null,
      notes: form.notes.trim(),
      owner_name: state.current_user.name,
    });
    setForm({
      ...form,
      item_summary: "",
      amount: "",
      supplier: "",
      pr_po_no: "",
      expected_delivery_date: "",
      notes: "",
    });
    setCreateOpen(false);
  };

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invTarget) return;
    addInvoice({
      year: Number(invForm.invoice_date.split("-")[0]) || activeYear,
      order_id: invTarget.id,
      customer_id: invTarget.customer_id,
      invoice_no: invForm.invoice_no.trim(),
      invoice_date: invForm.invoice_date,
      amount: Number(invForm.amount) || 0,
      due_date: invForm.due_date,
      follow_up_date: null,
      follow_up_notes: "",
      owner_name: state.current_user.name,
    });
    setInvTarget(null);
  };

  const handleExport = () => {
    exportRowsToExcel(
      yearOrders.map((o) => ({
        Customer: custMap.get(o.customer_id)?.name || "",
        Item: o.item_summary,
        "Amount (SAR)": o.amount,
        Supplier: o.supplier,
        "PR / PO No": o.pr_po_no,
        "Expected Date": o.expected_delivery_date || "",
        Delivered: o.delivered ? "Yes" : "No",
        Status: getOrderStatus(o),
        "Invoiced (SAR)": getOrderInvoicedAmount(o.id, state.invoices),
      })),
      `Energia-Orders-${activeYear}.xlsx`,
      "Pending Orders"
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Pending Orders — ${activeYear}`}
        subtitle="Track deliveries, suppliers, PR/PO numbers, and raise single or multiple partial invoices per order"
        actions={
          <>
            {yearOrders.length > 0 && (
              <Button variant="secondary" onClick={handleExport}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            <Button
              onClick={() => {
                setForm((f) => ({
                  ...f,
                  customer_id: state.customers[0]?.id || "",
                }));
                setCreateOpen(true);
              }}
              disabled={state.customers.length === 0}
            >
              <Plus className="h-4 w-4" /> New Order
            </Button>
          </>
        }
      />

      {state.customers.length === 0 ? (
        <EmptyState
          icon={<PackageCheck className="h-6 w-6" />}
          title="No customers yet"
          description="Add customers or convert a won quote to start tracking pending orders."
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
              label="Total Orders"
              value={String(yearOrders.length)}
              sub={`${yearOrders.filter((o) => o.delivered).length} delivered`}
            />
            <StatCard
              label="Open Order Value"
              value={formatSAR(pendingVal)}
              tone="navy"
            />
            <StatCard
              label="Past Expected Date"
              value={String(pastDueCount)}
              tone={pastDueCount > 0 ? "danger" : "success"}
            />
            <StatCard
              label="Invoiced Against Orders"
              value={formatSAR(totalInvoiced)}
              tone="info"
            />
          </div>

          <Card className="overflow-hidden">
            <div className="grid-scroll overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="bg-[#17365d] text-xs uppercase text-white">
                  <tr>
                    <th className="px-3 py-3">Customer</th>
                    <th className="px-3 py-3">Item / PR-PO</th>
                    <th className="px-3 py-3">Supplier</th>
                    <th className="px-3 py-3 text-right">Order Amt</th>
                    <th className="px-3 py-3 text-right">Invoiced</th>
                    <th className="px-3 py-3">Expected</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {yearOrders.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-400">
                        No pending orders yet.
                      </td>
                    </tr>
                  ) : (
                    yearOrders.map((o) => {
                      const status = getOrderStatus(o);
                      const invoiced = getOrderInvoicedAmount(o.id, state.invoices);
                      const remaining = Math.max(0, o.amount - invoiced);
                      return (
                        <tr key={o.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 font-semibold text-slate-900">
                            {custMap.get(o.customer_id)?.name || "Customer"}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="text-xs font-medium text-slate-900">
                              {o.item_summary}
                            </div>
                            {o.pr_po_no && (
                              <div className="text-[11px] text-slate-500">
                                {o.pr_po_no}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-600">
                            {o.supplier || "—"}
                          </td>
                          <td className="px-3 py-2.5 text-right text-xs font-semibold">
                            {formatSAR(o.amount)}
                          </td>
                          <td className="px-3 py-2.5 text-right text-xs">
                            <div className="font-semibold text-emerald-700">
                              {formatSAR(invoiced)}
                            </div>
                            {remaining > 0 && (
                              <div className="text-[10px] text-slate-400">
                                Rem: {formatSAR(remaining)}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-600">
                            {o.expected_delivery_date || "—"}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge
                              color={
                                status === "Delivered"
                                  ? "green"
                                  : status === "Past expected date"
                                  ? "red"
                                  : status === "No date"
                                  ? "slate"
                                  : "amber"
                              }
                            >
                              {status}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() =>
                                  updateOrder(o.id, {
                                    delivered: !o.delivered,
                                    delivered_date: !o.delivered ? todayISO() : null,
                                  })
                                }
                                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                                  o.delivered
                                    ? "bg-slate-100 text-slate-600"
                                    : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                }`}
                                title="Toggle Delivered"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {o.delivered ? "Undo" : "Delivered"}
                              </button>
                              <button
                                onClick={() => openInvoiceModal(o)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100"
                                title="Create Invoice (supports partial invoices)"
                              >
                                <Receipt className="h-3.5 w-3.5" /> Invoice
                              </button>
                              <button
                                onClick={() => deleteOrder(o.id)}
                                className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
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

      {/* New Order Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Pending Order"
      >
        <form onSubmit={handleSaveOrder} className="space-y-3.5">
          <Field label="Customer" required>
            <select
              value={form.customer_id}
              onChange={(e) => setForm({ ...form, customer_id: e.target.value })}
              className={inputCls}
            >
              {state.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Item / Product" required>
            <input
              type="text"
              required
              value={form.item_summary}
              onChange={(e) => setForm({ ...form, item_summary: e.target.value })}
              className={inputCls}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Amount (SAR)" required>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Supplier">
              <input
                type="text"
                value={form.supplier}
                onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Our P.R. / P.O. No.">
              <input
                type="text"
                value={form.pr_po_no}
                onChange={(e) => setForm({ ...form, pr_po_no: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Expected Delivery Date">
              <input
                type="date"
                value={form.expected_delivery_date}
                onChange={(e) =>
                  setForm({ ...form, expected_delivery_date: e.target.value })
                }
                className={inputCls}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Order</Button>
          </div>
        </form>
      </Modal>

      {/* Create Invoice Modal */}
      <Modal
        open={Boolean(invTarget)}
        onClose={() => setInvTarget(null)}
        title="Raise Invoice (Counts in Achieved Sales by Invoice Date)"
      >
        {invTarget && (
          <form onSubmit={handleCreateInvoice} className="space-y-3.5">
            <div className="rounded-xl bg-sky-50 p-3 text-xs text-sky-900">
              <strong>{custMap.get(invTarget.customer_id)?.name}</strong> •{" "}
              {invTarget.item_summary} • Order Total:{" "}
              <strong>{formatSAR(invTarget.amount)}</strong>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Invoice No." required>
                <input
                  type="text"
                  required
                  placeholder="e.g. INV-2027-001"
                  value={invForm.invoice_no}
                  onChange={(e) =>
                    setInvForm({ ...invForm, invoice_no: e.target.value })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Invoice Amount (SAR)" required>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="any"
                  value={invForm.amount}
                  onChange={(e) =>
                    setInvForm({ ...invForm, amount: e.target.value })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Invoice Date (Achieved Sales Date)" required>
                <input
                  type="date"
                  required
                  value={invForm.invoice_date}
                  onChange={(e) => {
                    const cust = custMap.get(invTarget.customer_id);
                    const days = cust ? paymentTermsToDays(cust.payment_terms) : 30;
                    setInvForm({
                      ...invForm,
                      invoice_date: e.target.value,
                      due_date: addDaysISO(e.target.value, days),
                    });
                  }}
                  className={inputCls}
                />
              </Field>
              <Field
                label="Payment Due Date"
                hint={`Auto from terms: ${custMap.get(invTarget.customer_id)?.payment_terms || "30 days"}`}
                required
              >
                <input
                  type="date"
                  required
                  value={invForm.due_date}
                  onChange={(e) =>
                    setInvForm({ ...invForm, due_date: e.target.value })
                  }
                  className={inputCls}
                />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setInvTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="success">
                Save Invoice
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
