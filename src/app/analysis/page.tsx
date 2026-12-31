"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { useCRM } from "@/context/CRMContext";
import {
  getMonthlyAchievedEffective,
  getMonthlyTargetsArray,
} from "@/lib/analytics";
import {
  MONTHS,
  formatPercent,
  formatSAR,
  getMonthFromISO,
} from "@/lib/utils";
import { Badge, Card, PageHeader } from "@/components/ui";

export default function AnalysisPage() {
  const { state, activeYear, setMonthlyAchievedOverride } = useCRM();
  const [editingMonth, setEditingMonth] = useState<number | null>(null);
  const [ovAmount, setOvAmount] = useState("");
  const [ovReason, setOvReason] = useState("");

  const targets = useMemo(
    () => getMonthlyTargetsArray(state, activeYear),
    [state, activeYear]
  );
  const achievedRows = useMemo(
    () => getMonthlyAchievedEffective(state, activeYear),
    [state, activeYear]
  );

  // Customer monthly forecast sums
  const forecastSums = useMemo(() => {
    const arr = new Array(12).fill(0);
    for (const f of state.customer_monthly_forecasts) {
      if (f.year === activeYear) {
        arr[f.month - 1] += Number(f.forecast_amount || 0);
      }
    }
    return arr;
  }, [state.customer_monthly_forecasts, activeYear]);

  // Distinct customers invoiced per month
  const custInvoicedCounts = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const set = new Set<string>();
      for (const inv of state.invoices) {
        if (inv.year === activeYear && getMonthFromISO(inv.invoice_date) === m) {
          set.add(inv.customer_id);
        }
      }
      return set.size;
    });
  }, [state.invoices, activeYear]);

  // Quarterly
  const quarters = useMemo(() => {
    return [0, 1, 2, 3].map((q) => {
      const sliceT = targets.slice(q * 3, q * 3 + 3).reduce((s, v) => s + v, 0);
      const sliceA = achievedRows
        .slice(q * 3, q * 3 + 3)
        .reduce((s, r) => s + r.effective, 0);
      const newCusts = state.customers.filter((c) => {
        if (!c.date_started || !c.date_started.startsWith(String(activeYear))) {
          return false;
        }
        const m = getMonthFromISO(c.date_started);
        return Math.floor((m - 1) / 3) === q;
      }).length;
      return {
        label: `Q${q + 1}`,
        target: sliceT,
        achieved: sliceA,
        variance: sliceA - sliceT,
        pct: sliceT > 0 ? sliceA / sliceT : 0,
        newCusts,
      };
    });
  }, [targets, achievedRows, state.customers, activeYear]);

  // Top 20 customers
  const top20 = useMemo(() => {
    const totals = new Map<string, number>();
    let grand = 0;
    for (const inv of state.invoices) {
      if (inv.year !== activeYear) continue;
      totals.set(inv.customer_id, (totals.get(inv.customer_id) || 0) + Number(inv.amount || 0));
      grand += Number(inv.amount || 0);
    }
    const custMap = new Map(state.customers.map((c) => [c.id, c.name]));
    let cum = 0;
    return Array.from(totals.entries())
      .map(([id, amt]) => ({ name: custMap.get(id) || "Customer", amount: amt }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 20)
      .map((row, idx) => {
        cum += row.amount;
        return {
          rank: idx + 1,
          ...row,
          share: grand > 0 ? row.amount / grand : 0,
          cumPct: grand > 0 ? cum / grand : 0,
        };
      });
  }, [state.invoices, state.customers, activeYear]);

  // Quote pipeline by category
  const pipelineRows = useMemo(() => {
    const yearQuotes = state.quotes.filter((q) => q.year === activeYear);
    return state.quote_categories.map((cat) => {
      const list = yearQuotes.filter((q) => q.category === cat);
      const val = list.reduce((s, q) => s + Number(q.value || 0), 0);
      const wval = list.reduce(
        (s, q) => s + Number(q.value || 0) * (Number(q.probability || 0) / 100),
        0
      );
      return {
        category: cat,
        count: list.length,
        value: val,
        weighted: wval,
        avgProb: val > 0 ? wval / val : 0,
      };
    });
  }, [state.quotes, state.quote_categories, activeYear]);

  // Lost orders by customer
  const lostByCust = useMemo(() => {
    const totals = new Map<string, number>();
    let grand = 0;
    for (const l of state.lost_orders) {
      if (l.year !== activeYear) continue;
      totals.set(l.customer_id, (totals.get(l.customer_id) || 0) + Number(l.amount || 0));
      grand += Number(l.amount || 0);
    }
    const custMap = new Map(state.customers.map((c) => [c.id, c.name]));
    return Array.from(totals.entries())
      .map(([id, amt]) => ({
        name: custMap.get(id) || "Customer",
        amount: amt,
        share: grand > 0 ? amt / grand : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 15);
  }, [state.lost_orders, state.customers, activeYear]);

  const totalTarget = targets.reduce((s, v) => s + v, 0);
  const totalAuto = achievedRows.reduce((s, r) => s + r.auto, 0);
  const totalEff = achievedRows.reduce((s, r) => s + r.effective, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Sales Analysis & Budget vs Achievement — ${activeYear}`}
        subtitle="Achieved auto-calculates from Invoices (Invoice Date). Click Override on any month to apply an optional manual adjustment."
      />

      {/* 1. Monthly performance + optional override */}
      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-[#17365d]">
          1. Monthly Performance (Budget vs Achievement)
        </div>
        <div className="grid-scroll overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="bg-[#17365d] text-white">
              <tr>
                <th className="px-3 py-2.5">Month</th>
                <th className="px-3 py-2.5 text-right">Target</th>
                <th className="px-3 py-2.5 text-right">Auto (Invoices)</th>
                <th className="px-3 py-2.5 text-right">Effective Achieved</th>
                <th className="px-3 py-2.5 text-right">Variance</th>
                <th className="px-3 py-2.5 text-right">Ach. %</th>
                <th className="px-3 py-2.5 text-right">Cust. Forecast</th>
                <th className="px-3 py-2.5 text-center">Cust. Inv.</th>
                <th className="px-3 py-2.5 text-right">Manual Override</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {MONTHS.map((m, idx) => {
                const row = achievedRows[idx];
                const tgt = targets[idx];
                const variance = row.effective - tgt;
                const pct = tgt > 0 ? row.effective / tgt : 0;
                const isEdit = editingMonth === idx + 1;
                return (
                  <tr key={m} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-semibold text-slate-900">
                      {m} {activeYear}
                    </td>
                    <td className="px-3 py-2 text-right">{formatSAR(tgt)}</td>
                    <td className="px-3 py-2 text-right text-slate-600">
                      {formatSAR(row.auto)}
                    </td>
                    <td className="px-3 py-2 text-right font-bold text-[#17365d]">
                      {formatSAR(row.effective)}
                      {row.override !== null && (
                        <span className="ml-1.5">
                          <Badge color="amber">Override</Badge>
                        </span>
                      )}
                    </td>
                    <td
                      className={`px-3 py-2 text-right font-semibold ${
                        variance >= 0 ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {formatSAR(variance)}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold">
                      {formatPercent(pct)}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-600">
                      {formatSAR(forecastSums[idx])}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {custInvoicedCounts[idx]}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {isEdit ? (
                        <div className="flex items-center justify-end gap-1">
                          <input
                            type="number"
                            value={ovAmount}
                            onChange={(e) => setOvAmount(e.target.value)}
                            placeholder="Amount"
                            className="w-24 rounded border border-slate-300 px-1.5 py-1 text-right text-xs"
                          />
                          <input
                            type="text"
                            value={ovReason}
                            onChange={(e) => setOvReason(e.target.value)}
                            placeholder="Reason"
                            className="w-24 rounded border border-slate-300 px-1.5 py-1 text-xs"
                          />
                          <button
                            onClick={() => {
                              setMonthlyAchievedOverride(
                                activeYear,
                                idx + 1,
                                Number(ovAmount) || 0,
                                ovReason.trim()
                              );
                              setEditingMonth(null);
                            }}
                            className="cursor-pointer rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setEditingMonth(idx + 1);
                              setOvAmount(
                                String(row.override ?? row.auto ?? 0)
                              );
                              setOvReason(row.reason);
                            }}
                            className="cursor-pointer rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            {row.override !== null ? "Edit Override" : "Override"}
                          </button>
                          {row.override !== null && (
                            <button
                              onClick={() =>
                                setMonthlyAchievedOverride(
                                  activeYear,
                                  idx + 1,
                                  null
                                )
                              }
                              className="cursor-pointer rounded p-1 text-slate-400 hover:text-rose-600"
                              title="Reset to Auto (Invoices)"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-[#dce6f1] font-bold text-[#17365d]">
                <td className="px-3 py-2.5">TOTAL</td>
                <td className="px-3 py-2.5 text-right">{formatSAR(totalTarget)}</td>
                <td className="px-3 py-2.5 text-right">{formatSAR(totalAuto)}</td>
                <td className="px-3 py-2.5 text-right">{formatSAR(totalEff)}</td>
                <td className="px-3 py-2.5 text-right">
                  {formatSAR(totalEff - totalTarget)}
                </td>
                <td className="px-3 py-2.5 text-right">
                  {totalTarget > 0 ? formatPercent(totalEff / totalTarget) : "—"}
                </td>
                <td className="px-3 py-2.5 text-right">
                  {formatSAR(forecastSums.reduce((s, v) => s + v, 0))}
                </td>
                <td colSpan={2} />
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      {/* 2. Quarterly + 3. Pipeline */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-[#17365d]">
            2. Quarterly Performance &amp; New Customers
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#17365d] text-white">
                <tr>
                  <th className="px-3 py-2">Quarter</th>
                  <th className="px-3 py-2 text-right">Target</th>
                  <th className="px-3 py-2 text-right">Achieved</th>
                  <th className="px-3 py-2 text-right">%</th>
                  <th className="px-3 py-2 text-center">New Cust.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quarters.map((q) => (
                  <tr key={q.label}>
                    <td className="px-3 py-2.5 font-bold">{q.label}</td>
                    <td className="px-3 py-2.5 text-right">{formatSAR(q.target)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold text-emerald-700">
                      {formatSAR(q.achieved)}
                    </td>
                    <td className="px-3 py-2.5 text-right">{formatPercent(q.pct)}</td>
                    <td className="px-3 py-2.5 text-center">
                      <Badge color="blue">{q.newCusts}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-[#17365d]">
            3. Quotation Pipeline by Category
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#17365d] text-white">
                <tr>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2 text-center">Quotes</th>
                  <th className="px-3 py-2 text-right">Value</th>
                  <th className="px-3 py-2 text-right">Weighted</th>
                  <th className="px-3 py-2 text-right">Avg Prob</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pipelineRows.map((p) => (
                  <tr key={p.category}>
                    <td className="px-3 py-2.5 font-semibold">{p.category}</td>
                    <td className="px-3 py-2.5 text-center">{p.count}</td>
                    <td className="px-3 py-2.5 text-right">{formatSAR(p.value)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold text-sky-700">
                      {formatSAR(p.weighted)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {formatPercent(p.avgProb)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* 4. Top 20 Customers + 5. Lost Orders by Customer */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-[#17365d]">
            4. Top 20 Customers (YTD Invoiced)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#17365d] text-white">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2 text-right">Achieved</th>
                  <th className="px-3 py-2 text-right">Share %</th>
                  <th className="px-3 py-2 text-right">Cum. %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {top20.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                      No invoiced sales yet for {activeYear}.
                    </td>
                  </tr>
                ) : (
                  top20.map((r) => (
                    <tr key={r.rank}>
                      <td className="px-3 py-2">{r.rank}</td>
                      <td className="px-3 py-2 font-semibold">{r.name}</td>
                      <td className="px-3 py-2 text-right">{formatSAR(r.amount)}</td>
                      <td className="px-3 py-2 text-right">{formatPercent(r.share)}</td>
                      <td className="px-3 py-2 text-right">{formatPercent(r.cumPct)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-[#17365d]">
            5. Lost Orders by Customer (Largest First)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#17365d] text-white">
                <tr>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2 text-right">Lost Amount</th>
                  <th className="px-3 py-2 text-right">Share %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lostByCust.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-6 text-center text-slate-400">
                      No lost orders recorded for {activeYear}.
                    </td>
                  </tr>
                ) : (
                  lostByCust.map((r) => (
                    <tr key={r.name}>
                      <td className="px-3 py-2 font-semibold">{r.name}</td>
                      <td className="px-3 py-2 text-right font-semibold text-rose-700">
                        {formatSAR(r.amount)}
                      </td>
                      <td className="px-3 py-2 text-right">{formatPercent(r.share)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
