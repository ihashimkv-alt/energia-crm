"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Download, FileSpreadsheet, Star, Wand2 } from "lucide-react";
import { useCRM } from "@/context/CRMContext";
import { getCustomerMonthlyAchieved } from "@/lib/analytics";
import {
  MONTHS,
  formatNumber,
  formatPercent,
} from "@/lib/utils";
import { exportRowsToExcel } from "@/lib/excel";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  inputCls,
} from "@/components/ui";

type ViewMode = "target_vs_ach" | "forecast_vs_ach" | "all";

export default function ForecastPage() {
  const {
    state,
    activeYear,
    updateCustomer,
    setCustomerMonthlyPlan,
    fillCustomerMonthlyEvenly,
  } = useCRM();

  const [viewMode, setViewMode] = useState<ViewMode>("all");
  const [search, setSearch] = useState("");
  const [importantOnly, setImportantOnly] = useState(false);
  const [fillModal, setFillModal] = useState<{
    customerId: string;
    customerName: string;
    field: "target_amount" | "forecast_amount";
  } | null>(null);
  const [fillAmount, setFillAmount] = useState("");

  const customers = useMemo(() => {
    return state.customers
      .filter((c) => {
        if (importantOnly && !c.is_important) return false;
        if (search.trim() && !c.name.toLowerCase().includes(search.toLowerCase())) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.is_important !== b.is_important) return a.is_important ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [state.customers, search, importantOnly]);

  const rows = useMemo(() => {
    return customers.map((c) => {
      const achieved = getCustomerMonthlyAchieved(state, activeYear, c.id);
      const target = new Array(12).fill(0);
      const forecast = new Array(12).fill(0);
      for (const f of state.customer_monthly_forecasts) {
        if (f.year === activeYear && f.customer_id === c.id) {
          target[f.month - 1] = Number(f.target_amount || 0);
          forecast[f.month - 1] = Number(f.forecast_amount || 0);
        }
      }
      const totalTarget = target.reduce((s, v) => s + v, 0);
      const totalForecast = forecast.reduce((s, v) => s + v, 0);
      const totalAchieved = achieved.reduce((s, v) => s + v, 0);
      return {
        customer: c,
        target,
        forecast,
        achieved,
        totalTarget,
        totalForecast,
        totalAchieved,
      };
    });
  }, [customers, state, activeYear]);

  const colTotals = useMemo(() => {
    const t = new Array(12).fill(0);
    const f = new Array(12).fill(0);
    const a = new Array(12).fill(0);
    let gtT = 0;
    let gtF = 0;
    let gtA = 0;
    let gtP = 0;
    for (const r of rows) {
      for (let i = 0; i < 12; i++) {
        t[i] += r.target[i];
        f[i] += r.forecast[i];
        a[i] += r.achieved[i];
      }
      gtT += r.totalTarget;
      gtF += r.totalForecast;
      gtA += r.totalAchieved;
      gtP += Number(r.customer.potential_value || 0);
    }
    return { t, f, a, gtT, gtF, gtA, gtP };
  }, [rows]);

  const showTarget = viewMode === "target_vs_ach" || viewMode === "all";
  const showForecast = viewMode === "forecast_vs_ach" || viewMode === "all";

  const handleExport = () => {
    exportRowsToExcel(
      rows.map((r) => {
        const obj: Record<string, unknown> = {
          Customer: r.customer.name,
          Important: r.customer.is_important ? "Yes" : "No",
        };
        MONTHS.forEach((m, i) => {
          obj[`${m} Target`] = r.target[i];
          obj[`${m} Forecast`] = r.forecast[i];
          obj[`${m} Achieved`] = r.achieved[i];
        });
        obj["Total Target"] = r.totalTarget;
        obj["Total Forecast"] = r.totalForecast;
        obj["Total Achieved"] = r.totalAchieved;
        obj["Achieved % vs Target"] =
          r.totalTarget > 0 ? `${((r.totalAchieved / r.totalTarget) * 100).toFixed(1)}%` : "";
        obj["Potential"] = r.customer.potential_value;
        return obj;
      }),
      `Energia-Forecast-${activeYear}.xlsx`,
      "Forecast"
    );
  };

  if (state.customers.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader
          title={`Customer Forecast & Target Plan — ${activeYear}`}
          subtitle="Monthly Target Plan, Forecast, and auto-calculated Achieved (by Invoice Date) per customer"
        />
        <EmptyState
          icon={<FileSpreadsheet className="h-6 w-6" />}
          title="No customers in forecast sheet yet"
          description="Add or bulk-import customers first, then enter their monthly Target Plan & Forecast across Jan–Dec."
          action={
            <Link
              href="/customers"
              className="rounded-xl bg-[#17365d] px-4 py-2 text-xs font-semibold text-white"
            >
              Add / Import Customers
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Customer Forecast & Target Plan — ${activeYear}`}
        subtitle="Target & Forecast are editable inline. Achieved auto-fills from Invoices by Invoice Date (SAR)."
        actions={
          <Button variant="secondary" onClick={handleExport}>
            <Download className="h-4 w-4" /> Export Excel
          </Button>
        }
      />

      {/* Toolbar */}
      <Card className="p-3.5">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Filter customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-56 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
            <button
              type="button"
              onClick={() => setImportantOnly(!importantOnly)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                importantOnly
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-slate-300 bg-white text-slate-600"
              }`}
            >
              <Star className={`h-3.5 w-3.5 ${importantOnly ? "fill-amber-500 text-amber-500" : ""}`} />
              Important
            </button>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs">
            {(
              [
                ["all", "All 3 (T / F / A)"],
                ["target_vs_ach", "Target vs Achieved"],
                ["forecast_vs_ach", "Forecast vs Achieved"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setViewMode(k)}
                className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold transition ${
                  viewMode === k
                    ? "bg-white text-[#17365d] shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Excel-like scrollable grid */}
      <Card className="overflow-hidden">
        <div className="grid-scroll overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-[#17365d] text-white">
              <tr>
                <th className="sticky left-0 z-20 min-w-[210px] border-r border-white/15 bg-[#17365d] px-3 py-2.5 text-left">
                  Customer ({rows.length})
                </th>
                {MONTHS.map((m, idx) => (
                  <th
                    key={m}
                    colSpan={(showTarget ? 1 : 0) + (showForecast ? 1 : 0) + 1}
                    className={`border-r border-white/15 px-2 py-1.5 text-center ${
                      idx % 2 === 1 ? "bg-[#214a7d]" : ""
                    }`}
                  >
                    {m}
                  </th>
                ))}
                <th
                  colSpan={5}
                  className="bg-[#0e2440] px-2 py-1.5 text-center"
                >
                  Annual Totals
                </th>
              </tr>
              <tr className="bg-[#1e4270] text-[10px] uppercase tracking-wider text-sky-100">
                <th className="sticky left-0 z-20 border-r border-white/15 bg-[#1e4270] px-3 py-1.5 text-left">
                  Name & Quick Fill
                </th>
                {MONTHS.map((m) => (
                  <React.Fragment key={m}>
                    {showTarget && <th className="min-w-[82px] border-r border-white/10 px-1.5 py-1 text-right">Target</th>}
                    {showForecast && <th className="min-w-[82px] border-r border-white/10 px-1.5 py-1 text-right">Forecast</th>}
                    <th className="min-w-[82px] border-r border-white/20 px-1.5 py-1 text-right">Ach.</th>
                  </React.Fragment>
                ))}
                <th className="min-w-[88px] border-r border-white/10 px-2 py-1 text-right">Tot. Target</th>
                <th className="min-w-[88px] border-r border-white/10 px-2 py-1 text-right">Tot. Fcst</th>
                <th className="min-w-[88px] border-r border-white/10 px-2 py-1 text-right">Tot. Ach.</th>
                <th className="min-w-[70px] border-r border-white/10 px-2 py-1 text-right">% Tgt</th>
                <th className="min-w-[88px] px-2 py-1 text-right">Potential</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {/* Totals Row */}
              <tr className="bg-[#dce6f1] font-bold text-[#17365d]">
                <td className="sticky left-0 z-10 border-r border-slate-300 bg-[#dce6f1] px-3 py-2">
                  TOTAL ({rows.length} customers)
                </td>
                {MONTHS.map((m, i) => (
                  <React.Fragment key={m}>
                    {showTarget && (
                      <td className="border-r border-slate-300/60 px-2 py-2 text-right">
                        {formatNumber(colTotals.t[i])}
                      </td>
                    )}
                    {showForecast && (
                      <td className="border-r border-slate-300/60 px-2 py-2 text-right">
                        {formatNumber(colTotals.f[i])}
                      </td>
                    )}
                    <td className="border-r border-slate-300 px-2 py-2 text-right">
                      {formatNumber(colTotals.a[i])}
                    </td>
                  </React.Fragment>
                ))}
                <td className="border-r border-slate-300/60 px-2 py-2 text-right">
                  {formatNumber(colTotals.gtT)}
                </td>
                <td className="border-r border-slate-300/60 px-2 py-2 text-right">
                  {formatNumber(colTotals.gtF)}
                </td>
                <td className="border-r border-slate-300/60 px-2 py-2 text-right">
                  {formatNumber(colTotals.gtA)}
                </td>
                <td className="border-r border-slate-300/60 px-2 py-2 text-right">
                  {colTotals.gtT > 0 ? formatPercent(colTotals.gtA / colTotals.gtT) : "—"}
                </td>
                <td className="px-2 py-2 text-right">
                  {formatNumber(colTotals.gtP)}
                </td>
              </tr>

              {rows.map((r) => {
                const c = r.customer;
                const rowBg = c.is_important ? "bg-sky-50/40" : "bg-white";
                return (
                  <tr key={c.id} className={`${rowBg} hover:bg-slate-50`}>
                    <td
                      className={`sticky left-0 z-10 border-r border-slate-200 px-3 py-2 ${rowBg}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          {c.is_important && (
                            <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
                          )}
                          <span className="truncate font-semibold text-slate-900">
                            {c.name}
                          </span>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setFillAmount(String(r.totalTarget || ""));
                              setFillModal({
                                customerId: c.id,
                                customerName: c.name,
                                field: "target_amount",
                              });
                            }}
                            title="Fill Annual Target evenly across Jan–Dec"
                            className="cursor-pointer rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 hover:bg-amber-100"
                          >
                            <Wand2 className="inline h-3 w-3" /> T
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFillAmount(String(r.totalForecast || ""));
                              setFillModal({
                                customerId: c.id,
                                customerName: c.name,
                                field: "forecast_amount",
                              });
                            }}
                            title="Fill Annual Forecast evenly across Jan–Dec"
                            className="cursor-pointer rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 hover:bg-sky-100"
                          >
                            <Wand2 className="inline h-3 w-3" /> F
                          </button>
                        </div>
                      </div>
                    </td>

                    {MONTHS.map((m, i) => (
                      <React.Fragment key={m}>
                        {showTarget && (
                          <td className="border-r border-slate-100 p-0.5">
                            <input
                              type="number"
                              value={r.target[i] || ""}
                              placeholder="0"
                              onChange={(e) =>
                                setCustomerMonthlyPlan(activeYear, c.id, i + 1, {
                                  target_amount: Number(e.target.value) || 0,
                                })
                              }
                              className="w-full rounded bg-amber-50/40 px-1.5 py-1 text-right text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-400"
                            />
                          </td>
                        )}
                        {showForecast && (
                          <td className="border-r border-slate-100 p-0.5">
                            <input
                              type="number"
                              value={r.forecast[i] || ""}
                              placeholder="0"
                              onChange={(e) =>
                                setCustomerMonthlyPlan(activeYear, c.id, i + 1, {
                                  forecast_amount: Number(e.target.value) || 0,
                                })
                              }
                              className="w-full rounded bg-sky-50/30 px-1.5 py-1 text-right text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-sky-400"
                            />
                          </td>
                        )}
                        <td className="border-r border-slate-200 px-2 py-1 text-right font-medium text-emerald-700">
                          {r.achieved[i] > 0 ? formatNumber(r.achieved[i]) : "—"}
                        </td>
                      </React.Fragment>
                    ))}

                    <td className="border-r border-slate-100 bg-slate-50 px-2 py-1 text-right font-semibold text-slate-900">
                      {formatNumber(r.totalTarget)}
                    </td>
                    <td className="border-r border-slate-100 bg-slate-50 px-2 py-1 text-right font-semibold text-slate-900">
                      {formatNumber(r.totalForecast)}
                    </td>
                    <td className="border-r border-slate-100 bg-slate-50 px-2 py-1 text-right font-bold text-emerald-700">
                      {formatNumber(r.totalAchieved)}
                    </td>
                    <td className="border-r border-slate-100 bg-slate-50 px-2 py-1 text-right font-semibold">
                      {r.totalTarget > 0
                        ? formatPercent(r.totalAchieved / r.totalTarget)
                        : "—"}
                    </td>
                    <td className="bg-slate-50 p-0.5">
                      <input
                        type="number"
                        value={c.potential_value || ""}
                        placeholder="0"
                        onChange={(e) =>
                          updateCustomer(c.id, {
                            potential_value: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded bg-transparent px-1.5 py-1 text-right text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-sky-400"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Even Fill Modal */}
      <Modal
        open={Boolean(fillModal)}
        onClose={() => setFillModal(null)}
        title={`Fill ${fillModal?.field === "target_amount" ? "Target" : "Forecast"} Evenly Across Jan–Dec`}
      >
        {fillModal && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              Enter the annual total for <strong>{fillModal.customerName}</strong>. It
              will be divided evenly across all 12 months of {activeYear}.
            </p>
            <Field label="Annual Total (SAR)">
              <input
                type="number"
                value={fillAmount}
                onChange={(e) => setFillAmount(e.target.value)}
                className={inputCls}
                autoFocus
              />
            </Field>
            <div className="text-xs text-slate-500">
              Monthly amount:{" "}
              <strong>{formatNumber((Number(fillAmount) || 0) / 12, 2)} SAR/mo</strong>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setFillModal(null)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  fillCustomerMonthlyEvenly(
                    activeYear,
                    fillModal.customerId,
                    fillModal.field,
                    Number(fillAmount) || 0
                  );
                  setFillModal(null);
                }}
              >
                Apply to Jan–Dec
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
