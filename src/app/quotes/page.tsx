"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRightCircle,
  Download,
  FileText,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { useCRM } from "@/context/CRMContext";
import type { Quote, QuoteStatus } from "@/lib/types";
import {
  QUOTE_STATUSES,
  formatPercent,
  formatSAR,
  todayISO,
} from "@/lib/utils";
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

export default function QuotesPage() {
  const {
    state,
    activeYear,
    addQuote,
    updateQuote,
    deleteQuote,
    convertQuoteToOrder,
    markQuoteLost,
  } = useCRM();

  const [categoryTab, setCategoryTab] = useState<string>("All");
  const [createOpen, setCreateOpen] = useState(false);
  const [convertTarget, setConvertTarget] = useState<Quote | null>(null);
  const [lostTarget, setLostTarget] = useState<Quote | null>(null);
  const [lostReason, setLostReason] = useState("");
  const [orderDetails, setOrderDetails] = useState({
    supplier: "",
    pr_po_no: "",
    expected_delivery_date: todayISO(),
  });

  const [form, setForm] = useState({
    quote_no: "",
    category: state.quote_categories[0] || "Consumables",
    customer_id: state.customers[0]?.id || "",
    product_summary: "",
    value: "",
    probability: "50",
    status: "Active" as QuoteStatus,
    follow_up_date: "",
    notes: "",
    drive_url: "",
  });

  const custMap = useMemo(
    () => new Map(state.customers.map((c) => [c.id, c.name])),
    [state.customers]
  );

  const yearQuotes = useMemo(
    () => state.quotes.filter((q) => q.year === activeYear),
    [state.quotes, activeYear]
  );

  const filtered = useMemo(() => {
    if (categoryTab === "All") return yearQuotes;
    return yearQuotes.filter((q) => q.category === categoryTab);
  }, [yearQuotes, categoryTab]);

  const activeList = filtered.filter((q) => q.status !== "Won" && q.status !== "Lost");
  const totalValue = activeList.reduce((s, q) => s + Number(q.value || 0), 0);
  const weightedValue = activeList.reduce(
    (s, q) => s + Number(q.value || 0) * (Number(q.probability || 0) / 100),
    0
  );
  const avgProb = totalValue > 0 ? weightedValue / totalValue : 0;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cid = form.customer_id || state.customers[0]?.id;
    if (!cid || !form.product_summary.trim()) return;
    addQuote({
      year: activeYear,
      quote_no: form.quote_no.trim(),
      category: form.category,
      customer_id: cid,
      product_summary: form.product_summary.trim(),
      value: Number(form.value) || 0,
      probability: Math.max(0, Math.min(100, Number(form.probability) || 0)),
      status: form.status,
      follow_up_date: form.follow_up_date || null,
      notes: form.notes.trim(),
      drive_url: form.drive_url.trim(),
      owner_name: state.current_user.name,
    });
    setForm({
      ...form,
      quote_no: "",
      product_summary: "",
      value: "",
      notes: "",
      drive_url: "",
    });
    setCreateOpen(false);
  };

  const handleExport = () => {
    exportRowsToExcel(
      filtered.map((q) => ({
        "Quote No": q.quote_no,
        Category: q.category,
        Customer: custMap.get(q.customer_id) || "",
        "Product Summary": q.product_summary,
        "Value (SAR)": q.value,
        "Probability %": q.probability,
        "Weighted Value": (q.value * q.probability) / 100,
        Status: q.status,
        "Follow-up": q.follow_up_date || "",
      })),
      `Energia-Quotes-${activeYear}.xlsx`,
      "Quotes"
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Quotes Pipeline — ${activeYear}`}
        subtitle="Simple total value & product summary with automatic Weighted Value (SAR)"
        actions={
          <>
            {yearQuotes.length > 0 && (
              <Button variant="secondary" onClick={handleExport}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            <Button
              onClick={() => {
                setForm((f) => ({
                  ...f,
                  customer_id: state.customers[0]?.id || "",
                  category:
                    categoryTab !== "All"
                      ? categoryTab
                      : state.quote_categories[0] || "Consumables",
                }));
                setCreateOpen(true);
              }}
              disabled={state.customers.length === 0}
            >
              <Plus className="h-4 w-4" /> New Quote
            </Button>
          </>
        }
      />

      {state.customers.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="Add customers before creating quotes"
          description="Create or import customers first to link your Consumables, Welding Machines, and Budgetary quotations."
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
            <StatCard label="Open Quotes" value={String(activeList.length)} />
            <StatCard label="Open Value" value={formatSAR(totalValue)} tone="navy" />
            <StatCard
              label="Weighted Value"
              value={formatSAR(weightedValue)}
              tone="info"
            />
            <StatCard
              label="Avg Probability"
              value={formatPercent(avgProb)}
              sub="Weighted by value"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {["All", ...state.quote_categories].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryTab(cat)}
                className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-bold transition ${
                  categoryTab === cat
                    ? "border-[#17365d] bg-[#17365d] text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <Card className="overflow-hidden">
            <div className="grid-scroll overflow-x-auto">
              <table className="w-full min-w-[880px] text-left text-sm">
                <thead className="bg-[#17365d] text-xs uppercase text-white">
                  <tr>
                    <th className="px-3 py-3">Quote / Cat.</th>
                    <th className="px-3 py-3">Customer</th>
                    <th className="px-3 py-3">Product Summary</th>
                    <th className="px-3 py-3 text-right">Value</th>
                    <th className="px-3 py-3 text-right">Prob %</th>
                    <th className="px-3 py-3 text-right">Weighted</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-400">
                        No quotes in this view yet.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((q) => {
                      const weighted = (q.value * q.probability) / 100;
                      const isClosed = q.status === "Won" || q.status === "Lost";
                      return (
                        <tr key={q.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5">
                            <div className="text-xs font-bold text-slate-900">
                              {q.quote_no || "—"}
                            </div>
                            <Badge color="blue">{q.category}</Badge>
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-900">
                            {custMap.get(q.customer_id) || "Customer"}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-600">
                            {q.product_summary}
                            {q.follow_up_date && (
                              <div className="text-[10px] text-slate-400">
                                Follow-up: {q.follow_up_date}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right text-xs font-semibold">
                            {formatSAR(q.value)}
                          </td>
                          <td className="px-3 py-2.5 text-right text-xs">
                            {q.probability}%
                          </td>
                          <td className="px-3 py-2.5 text-right text-xs font-bold text-[#17365d]">
                            {formatSAR(weighted)}
                          </td>
                          <td className="px-3 py-2.5">
                            <select
                              value={q.status}
                              onChange={(e) =>
                                updateQuote(q.id, {
                                  status: e.target.value as QuoteStatus,
                                })
                              }
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold"
                            >
                              {QUOTE_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center justify-end gap-1">
                              {!isClosed && (
                                <>
                                  <button
                                    onClick={() => {
                                      setConvertTarget(q);
                                      setOrderDetails({
                                        supplier: "",
                                        pr_po_no: "",
                                        expected_delivery_date: todayISO(),
                                      });
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                                    title="Convert to Pending Order"
                                  >
                                    <ArrowRightCircle className="h-3.5 w-3.5" /> Order
                                  </button>
                                  <button
                                    onClick={() => {
                                      setLostTarget(q);
                                      setLostReason("");
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                                    title="Mark Lost"
                                  >
                                    <XCircle className="h-3.5 w-3.5" /> Lost
                                  </button>
                                </>
                              )}
                              <button
                                onClick={() => deleteQuote(q.id)}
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

      {/* Create Quote Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Quotation"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Quote Ref. No.">
              <input
                type="text"
                placeholder="e.g. QT-2027-001"
                value={form.quote_no}
                onChange={(e) => setForm({ ...form, quote_no: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Category" required>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={inputCls}
              >
                {state.quote_categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
          </div>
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
          <Field label="Product Summary" required>
            <input
              type="text"
              required
              placeholder="e.g. MIG Wire ER70S-6 & Electrodes"
              value={form.product_summary}
              onChange={(e) =>
                setForm({ ...form, product_summary: e.target.value })
              }
              className={inputCls}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Total Value (SAR)" required>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Win Probability (%)">
              <input
                type="number"
                min="0"
                max="100"
                value={form.probability}
                onChange={(e) =>
                  setForm({ ...form, probability: e.target.value })
                }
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
          </div>
          <div className="rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-900">
            Weighted Value:{" "}
            <strong>
              {formatSAR(
                ((Number(form.value) || 0) * (Number(form.probability) || 0)) / 100
              )}
            </strong>
          </div>
          <Field label="Notes">
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={inputCls}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Quote</Button>
          </div>
        </form>
      </Modal>

      {/* Convert Quote to Order Modal */}
      <Modal
        open={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title="Convert Quote to Pending Order"
      >
        {convertTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              convertQuoteToOrder(convertTarget.id, {
                supplier: orderDetails.supplier.trim(),
                pr_po_no: orderDetails.pr_po_no.trim(),
                expected_delivery_date:
                  orderDetails.expected_delivery_date || null,
              });
              setConvertTarget(null);
            }}
            className="space-y-3.5"
          >
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
              <strong>{custMap.get(convertTarget.customer_id)}</strong> —{" "}
              {convertTarget.product_summary} ({formatSAR(convertTarget.value)})
            </div>
            <Field label="Supplier">
              <input
                type="text"
                value={orderDetails.supplier}
                onChange={(e) =>
                  setOrderDetails({ ...orderDetails, supplier: e.target.value })
                }
                className={inputCls}
              />
            </Field>
            <Field label="Our P.R. / P.O. No.">
              <input
                type="text"
                value={orderDetails.pr_po_no}
                onChange={(e) =>
                  setOrderDetails({ ...orderDetails, pr_po_no: e.target.value })
                }
                className={inputCls}
              />
            </Field>
            <Field label="Expected Delivery Date">
              <input
                type="date"
                value={orderDetails.expected_delivery_date}
                onChange={(e) =>
                  setOrderDetails({
                    ...orderDetails,
                    expected_delivery_date: e.target.value,
                  })
                }
                className={inputCls}
              />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setConvertTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="success">
                Create Pending Order
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Mark Lost Modal */}
      <Modal
        open={Boolean(lostTarget)}
        onClose={() => setLostTarget(null)}
        title="Mark Quote as Lost"
      >
        {lostTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              markQuoteLost(lostTarget.id, lostReason.trim() || "Not specified");
              setLostTarget(null);
            }}
            className="space-y-3.5"
          >
            <p className="text-xs text-slate-600">
              {custMap.get(lostTarget.customer_id)} — {lostTarget.product_summary} (
              {formatSAR(lostTarget.value)})
            </p>
            <Field label="Lost Reason" required>
              <input
                type="text"
                required
                placeholder="e.g. Price too high, delivery time, competitor..."
                value={lostReason}
                onChange={(e) => setLostReason(e.target.value)}
                className={inputCls}
                autoFocus
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setLostTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger">
                Move to Lost Orders
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
