"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Boxes, Download, Plus, Trash2 } from "lucide-react";
import { useCRM } from "@/context/CRMContext";
import {
  MATERIAL_UNITS,
  MONTHS,
  formatNumber,
  getMonthlyMaterialSplit,
} from "@/lib/utils";
import { exportRowsToExcel } from "@/lib/excel";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  PageHeader,
  inputCls,
} from "@/components/ui";

export default function MaterialForecastPage() {
  const {
    state,
    activeYear,
    addMaterialForecast,
    deleteMaterialForecast,
  } = useCRM();

  const [tab, setTab] = useState<"customer" | "summary">("customer");
  const [filterCustomer, setFilterCustomer] = useState<string>("All");
  const [search, setSearch] = useState("");

  const [form, setForm] = useState({
    customer_id: state.customers[0]?.id || "",
    material_name: "",
    brand: "",
    unit: "kg",
    quantity: "",
    start_month: 1,
    end_month: 1,
    notes: "",
  });

  const custMap = useMemo(
    () => new Map(state.customers.map((c) => [c.id, c.name])),
    [state.customers]
  );

  const yearEntries = useMemo(() => {
    return state.material_forecasts.filter((m) => m.year === activeYear);
  }, [state.material_forecasts, activeYear]);

  const filteredEntries = useMemo(() => {
    return yearEntries.filter((m) => {
      if (filterCustomer !== "All" && m.customer_id !== filterCustomer) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const cname = (custMap.get(m.customer_id) || "").toLowerCase();
        return (
          m.material_name.toLowerCase().includes(q) ||
          m.brand.toLowerCase().includes(q) ||
          cname.includes(q)
        );
      }
      return true;
    });
  }, [yearEntries, filterCustomer, search, custMap]);

  // Procurement roll-up summary across ALL customers (total split evenly across range)
  const summaryRows = useMemo(() => {
    const map = new Map<
      string,
      {
        material_name: string;
        brand: string;
        unit: string;
        months: number[];
        total: number;
        customers: Set<string>;
      }
    >();
    for (const entry of yearEntries) {
      const key = `${entry.material_name.trim().toLowerCase()}|${entry.brand.trim().toLowerCase()}|${entry.unit.trim().toLowerCase()}`;
      if (!map.has(key)) {
        map.set(key, {
          material_name: entry.material_name.trim(),
          brand: entry.brand.trim(),
          unit: entry.unit.trim(),
          months: new Array(12).fill(0),
          total: 0,
          customers: new Set(),
        });
      }
      const bucket = map.get(key)!;
      const split = getMonthlyMaterialSplit(
        Number(entry.quantity || 0),
        entry.start_month,
        entry.end_month
      );
      for (let i = 0; i < 12; i++) {
        bucket.months[i] += split[i];
      }
      bucket.total += Number(entry.quantity || 0);
      bucket.customers.add(entry.customer_id);
    }
    return Array.from(map.values())
      .filter((r) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          r.material_name.toLowerCase().includes(q) ||
          r.brand.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.material_name.localeCompare(b.material_name));
  }, [yearEntries, search]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cid = form.customer_id || state.customers[0]?.id;
    if (!cid || !form.material_name.trim() || Number(form.quantity) <= 0) return;
    const s = Number(form.start_month);
    const end = Math.max(s, Number(form.end_month));
    addMaterialForecast({
      year: activeYear,
      customer_id: cid,
      material_name: form.material_name.trim(),
      brand: form.brand.trim(),
      unit: form.unit,
      quantity: Number(form.quantity),
      start_month: s,
      end_month: end,
      notes: form.notes.trim(),
    });
    setForm({ ...form, material_name: "", brand: "", quantity: "", notes: "" });
  };

  const handleExportSummary = () => {
    exportRowsToExcel(
      summaryRows.map((r) => {
        const obj: Record<string, unknown> = {
          Material: r.material_name,
          Brand: r.brand,
          Unit: r.unit,
          Customers: r.customers.size,
        };
        MONTHS.forEach((m, i) => {
          obj[m] = Number(r.months[i].toFixed(2));
        });
        obj["Annual Total"] = Number(r.total.toFixed(2));
        return obj;
      }),
      `Energia-Material-Summary-${activeYear}.xlsx`,
      "Material Summary"
    );
  };

  const handleExportCustomerEntries = () => {
    exportRowsToExcel(
      filteredEntries.map((r) => {
        const split = getMonthlyMaterialSplit(r.quantity, r.start_month, r.end_month);
        const obj: Record<string, unknown> = {
          Customer: custMap.get(r.customer_id) || "",
          Material: r.material_name,
          Brand: r.brand,
          Unit: r.unit,
          "Total Qty": r.quantity,
          "From Month": MONTHS[r.start_month - 1],
          "To Month": MONTHS[r.end_month - 1],
        };
        MONTHS.forEach((m, i) => {
          obj[m] = Number(split[i].toFixed(2));
        });
        return obj;
      }),
      `Energia-Customer-Materials-${activeYear}.xlsx`,
      "By Customer"
    );
  };

  if (state.customers.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader
          title={`Material Demand Forecast — ${activeYear}`}
          subtitle="Plan stock & procurement per customer by month (total quantity split evenly across From–To range)"
        />
        <EmptyState
          icon={<Boxes className="h-6 w-6" />}
          title="Add customers first"
          description="Once customers are added, you can forecast each customer's monthly material demand and generate the procurement Material Summary automatically."
          action={
            <Link
              href="/customers"
              className="rounded-xl bg-[#17365d] px-4 py-2 text-xs font-semibold text-white"
            >
              Go to Customers
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Material Demand Forecast — ${activeYear}`}
        subtitle="Enter total quantity for a single month or a From–To range (automatically split evenly across those months for stock & procurement)"
        actions={
          <Button
            variant="secondary"
            onClick={
              tab === "summary" ? handleExportSummary : handleExportCustomerEntries
            }
          >
            <Download className="h-4 w-4" /> Export{" "}
            {tab === "summary" ? "Summary" : "Excel"}
          </Button>
        }
      />

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setTab("customer")}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              tab === "customer"
                ? "bg-[#17365d] text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            By Customer ({yearEntries.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("summary")}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              tab === "summary"
                ? "bg-[#17365d] text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Material Summary (Procurement: {summaryRows.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            placeholder="Search material or brand..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-52 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
          />
          {tab === "customer" && (
            <select
              value={filterCustomer}
              onChange={(e) => setFilterCustomer(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
            >
              <option value="All">All Customers</option>
              {state.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {tab === "customer" && (
        <>
          {/* Add Material Forecast Entry */}
          <Card className="p-4 sm:p-5">
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              Add Customer Material Forecast
            </h2>
            <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Customer" required>
                <select
                  value={form.customer_id || state.customers[0]?.id || ""}
                  onChange={(e) =>
                    setForm({ ...form, customer_id: e.target.value })
                  }
                  className={inputCls}
                >
                  {state.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Material / Item" required>
                <input
                  type="text"
                  required
                  placeholder="e.g. E7018 Electrode 3.2mm"
                  value={form.material_name}
                  onChange={(e) =>
                    setForm({ ...form, material_name: e.target.value })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Brand">
                <input
                  type="text"
                  placeholder="e.g. ESAB / Kiswel"
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Total Qty *" required>
                  <input
                    type="number"
                    required
                    step="any"
                    min="0.01"
                    placeholder="e.g. 600"
                    value={form.quantity}
                    onChange={(e) =>
                      setForm({ ...form, quantity: e.target.value })
                    }
                    className={inputCls}
                  />
                </Field>
                <Field label="Unit">
                  <select
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className={inputCls}
                  >
                    {MATERIAL_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="From Month">
                <select
                  value={form.start_month}
                  onChange={(e) => {
                    const s = Number(e.target.value);
                    setForm({
                      ...form,
                      start_month: s,
                      end_month: Math.max(s, form.end_month),
                    });
                  }}
                  className={inputCls}
                >
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m} {activeYear}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="To Month"
                hint={
                  form.end_month > form.start_month && Number(form.quantity) > 0
                    ? `Split evenly: ${formatNumber(
                        Number(form.quantity) /
                          (form.end_month - form.start_month + 1),
                        1
                      )} ${form.unit}/mo`
                    : "Same month = full qty in that month"
                }
              >
                <select
                  value={form.end_month}
                  onChange={(e) =>
                    setForm({ ...form, end_month: Number(e.target.value) })
                  }
                  className={inputCls}
                >
                  {MONTHS.map((m, i) => (
                    <option
                      key={m}
                      value={i + 1}
                      disabled={i + 1 < form.start_month}
                    >
                      {m} {activeYear}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Notes">
                <input
                  type="text"
                  placeholder="Optional"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <div className="flex items-end">
                <Button type="submit" className="w-full">
                  <Plus className="h-4 w-4" /> Add Forecast Row
                </Button>
              </div>
            </form>
          </Card>

          {/* Customer entries table */}
          <Card className="overflow-hidden">
            <div className="grid-scroll overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-xs">
                <thead className="bg-[#17365d] text-white">
                  <tr>
                    <th className="px-3 py-2.5">Customer</th>
                    <th className="px-3 py-2.5">Material</th>
                    <th className="px-3 py-2.5">Brand</th>
                    <th className="px-3 py-2.5 text-right">Total Qty</th>
                    <th className="px-3 py-2.5">Range</th>
                    {MONTHS.map((m) => (
                      <th key={m} className="px-1.5 py-2.5 text-right">
                        {m}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-right">Del</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEntries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={18}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        No material forecast rows yet.
                      </td>
                    </tr>
                  ) : (
                    filteredEntries.map((entry) => {
                      const split = getMonthlyMaterialSplit(
                        entry.quantity,
                        entry.start_month,
                        entry.end_month
                      );
                      return (
                        <tr key={entry.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-semibold text-slate-900">
                            {custMap.get(entry.customer_id) || "Customer"}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-800">
                            {entry.material_name}
                          </td>
                          <td className="px-3 py-2">
                            {entry.brand ? (
                              <Badge color="blue">{entry.brand}</Badge>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="px-3 py-2 text-right font-bold text-[#17365d]">
                            {formatNumber(entry.quantity, 1)} {entry.unit}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-slate-600">
                            {entry.start_month === entry.end_month
                              ? MONTHS[entry.start_month - 1]
                              : `${MONTHS[entry.start_month - 1]}–${MONTHS[entry.end_month - 1]}`}
                          </td>
                          {split.map((qty, idx) => (
                            <td
                              key={idx}
                              className={`px-1.5 py-2 text-right ${
                                qty > 0
                                  ? "bg-sky-50/70 font-semibold text-sky-900"
                                  : "text-slate-300"
                              }`}
                            >
                              {qty > 0 ? formatNumber(qty, 1) : "·"}
                            </td>
                          ))}
                          <td className="px-3 py-2 text-right">
                            <button
                              onClick={() => deleteMaterialForecast(entry.id)}
                              className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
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

      {tab === "summary" && (
        <Card className="overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <strong>Procurement Summary:</strong> Combined monthly demand for each{" "}
            <strong>Material + Brand + Unit</strong> summed across all customers
            for {activeYear}.
          </div>
          <div className="grid-scroll overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-xs">
              <thead className="bg-[#17365d] text-white">
                <tr>
                  <th className="px-3 py-2.5">Material</th>
                  <th className="px-3 py-2.5">Brand</th>
                  <th className="px-3 py-2.5">Unit</th>
                  <th className="px-3 py-2.5 text-center">Cust.</th>
                  {MONTHS.map((m) => (
                    <th key={m} className="px-2 py-2.5 text-right">
                      {m}
                    </th>
                  ))}
                  <th className="bg-[#0e2440] px-3 py-2.5 text-right">
                    Annual Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summaryRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={17}
                      className="px-4 py-8 text-center text-slate-400"
                    >
                      Add entries in the &ldquo;By Customer&rdquo; tab to generate the
                      procurement summary.
                    </td>
                  </tr>
                ) : (
                  summaryRows.map((r, i) => (
                    <tr key={i} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {r.material_name}
                      </td>
                      <td className="px-3 py-2.5">
                        {r.brand ? <Badge color="blue">{r.brand}</Badge> : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{r.unit}</td>
                      <td className="px-3 py-2.5 text-center">
                        <Badge color="slate">{r.customers.size}</Badge>
                      </td>
                      {r.months.map((q, idx) => (
                        <td
                          key={idx}
                          className={`px-2 py-2.5 text-right ${
                            q > 0
                              ? "bg-emerald-50/50 font-semibold text-emerald-900"
                              : "text-slate-300"
                          }`}
                        >
                          {q > 0 ? formatNumber(q, 1) : "·"}
                        </td>
                      ))}
                      <td className="bg-[#dce6f1] px-3 py-2.5 text-right font-bold text-[#17365d]">
                        {formatNumber(r.total, 1)} {r.unit}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
