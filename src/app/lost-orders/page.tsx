"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Plus, Trash2, TrendingDown } from "lucide-react";
import { useCRM } from "@/context/CRMContext";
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

export default function LostOrdersPage() {
  const { state, activeYear, addLostOrder, deleteLostOrder } = useCRM();
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    customer_id: state.customers[0]?.id || "",
    product_summary: "",
    amount: "",
    lost_reason: "",
    lost_date: todayISO(),
  });

  const custMap = useMemo(
    () => new Map(state.customers.map((c) => [c.id, c.name])),
    [state.customers]
  );

  const list = useMemo(
    () => state.lost_orders.filter((l) => l.year === activeYear),
    [state.lost_orders, activeYear]
  );

  const totalLost = list.reduce((s, l) => s + Number(l.amount || 0), 0);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cid = form.customer_id || state.customers[0]?.id;
    if (!cid || !form.product_summary.trim()) return;
    addLostOrder({
      year: activeYear,
      quote_id: null,
      customer_id: cid,
      product_summary: form.product_summary.trim(),
      amount: Number(form.amount) || 0,
      lost_reason: form.lost_reason.trim(),
      lost_date: form.lost_date,
      owner_name: state.current_user.name,
    });
    setForm({
      ...form,
      product_summary: "",
      amount: "",
      lost_reason: "",
    });
    setCreateOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Lost Orders — ${activeYear}`}
        subtitle="Track lost deals and reasons to improve follow-up and pricing strategy"
        actions={
          <>
            {list.length > 0 && (
              <Button
                variant="secondary"
                onClick={() =>
                  exportRowsToExcel(
                    list.map((l) => ({
                      Date: l.lost_date,
                      Customer: custMap.get(l.customer_id) || "",
                      Product: l.product_summary,
                      "Total Amount (SAR)": l.amount,
                      "Lost Reason": l.lost_reason,
                    })),
                    `Energia-Lost-Orders-${activeYear}.xlsx`,
                    "Lost Orders"
                  )
                }
              >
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
              <Plus className="h-4 w-4" /> Log Lost Order
            </Button>
          </>
        }
      />

      {state.customers.length === 0 ? (
        <EmptyState
          icon={<TrendingDown className="h-6 w-6" />}
          title="No customers yet"
          description="Add customers or mark a quote as Lost to record lost orders."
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
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <StatCard label="Lost Orders" value={String(list.length)} />
            <StatCard
              label="Total Lost Value"
              value={formatSAR(totalLost)}
              tone="danger"
            />
          </div>

          <Card className="overflow-hidden">
            <div className="grid-scroll overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="bg-[#17365d] text-xs uppercase text-white">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Lost Reason</th>
                    <th className="px-4 py-3 text-right">Del</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {list.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-400">
                        No lost orders recorded for {activeYear}.
                      </td>
                    </tr>
                  ) : (
                    list.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 text-xs text-slate-500">
                          {l.lost_date}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">
                          {custMap.get(l.customer_id) || "Customer"}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">
                          {l.product_summary}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs font-bold text-rose-700">
                          {formatSAR(l.amount)}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge color="red">{l.lost_reason || "Unspecified"}</Badge>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            onClick={() => deleteLostOrder(l.id)}
                            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log Lost Order"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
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
              value={form.product_summary}
              onChange={(e) =>
                setForm({ ...form, product_summary: e.target.value })
              }
              className={inputCls}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Total Amount (SAR)" required>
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
            <Field label="Date">
              <input
                type="date"
                value={form.lost_date}
                onChange={(e) =>
                  setForm({ ...form, lost_date: e.target.value })
                }
                className={inputCls}
              />
            </Field>
          </div>
          <Field label="Lost Reason" required>
            <input
              type="text"
              required
              placeholder="e.g. Price, delivery lead time, stock unavailable..."
              value={form.lost_reason}
              onChange={(e) =>
                setForm({ ...form, lost_reason: e.target.value })
              }
              className={inputCls}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger">
              Save Lost Order
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
