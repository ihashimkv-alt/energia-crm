"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FileText,
  PackageCheck,
  Receipt,
  TrendingDown,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCRM } from "@/context/CRMContext";
import {
  getInvoiceStatus,
  getMonthlyAchievedEffective,
  getMonthlyTargetsArray,
  getOrderStatus,
} from "@/lib/analytics";
import {
  MONTHS,
  formatNumber,
  formatPercent,
  formatSAR,
  todayISO,
} from "@/lib/utils";
import { Badge, Card, PageHeader, StatCard } from "@/components/ui";

export default function DashboardPage() {
  const { state, activeYear, updateYearSettings, notifications } = useCRM();

  const fy = state.fiscal_years.find((f) => f.year === activeYear) ?? {
    year: activeYear,
    is_active: true,
    report_month: 1,
    due_soon_days: 7,
  };
  const reportMonth = fy.report_month;
  const dueSoonDays = fy.due_soon_days;
  const today = todayISO();

  const monthlyTargets = useMemo(
    () => getMonthlyTargetsArray(state, activeYear),
    [state, activeYear]
  );
  const monthlyAchievedRows = useMemo(
    () => getMonthlyAchievedEffective(state, activeYear),
    [state, activeYear]
  );

  const annualTarget = monthlyTargets.reduce((s, v) => s + v, 0);
  const monthTarget = monthlyTargets[reportMonth - 1] ?? 0;
  const monthAchieved = monthlyAchievedRows[reportMonth - 1]?.effective ?? 0;
  const monthPct = monthTarget > 0 ? monthAchieved / monthTarget : 0;

  const ytdTarget = monthlyTargets
    .slice(0, reportMonth)
    .reduce((s, v) => s + v, 0);
  const ytdAchieved = monthlyAchievedRows
    .slice(0, reportMonth)
    .reduce((s, r) => s + r.effective, 0);
  const ytdPct = ytdTarget > 0 ? ytdAchieved / ytdTarget : 0;
  const ytdGap = Math.max(0, ytdTarget - ytdAchieved);
  const remainingYear = Math.max(0, annualTarget - ytdAchieved);
  const monthsLeft = Math.max(1, 12 - reportMonth);
  const neededPerMonthLeft = reportMonth < 12 ? remainingYear / monthsLeft : remainingYear;
  const avgPerMonth = reportMonth > 0 ? ytdAchieved / reportMonth : 0;
  const yearEndPace = avgPerMonth * 12;

  // Quotes (open / active)
  const yearQuotes = state.quotes.filter((q) => q.year === activeYear);
  const openQuotes = yearQuotes.filter((q) => q.status !== "Won" && q.status !== "Lost");
  const openQuoteValue = openQuotes.reduce((s, q) => s + Number(q.value || 0), 0);
  const weightedQuoteValue = openQuotes.reduce(
    (s, q) => s + Number(q.value || 0) * (Number(q.probability || 0) / 100),
    0
  );

  // Pending Orders
  const pendingOrders = state.orders.filter(
    (o) => o.year === activeYear && !o.delivered
  );
  const pendingOrdersValue = pendingOrders.reduce((s, o) => s + Number(o.amount || 0), 0);
  const pastDueOrdersCount = pendingOrders.filter(
    (o) => getOrderStatus(o, today) === "Past expected date"
  ).length;

  // Lost Orders
  const lostOrders = state.lost_orders.filter((l) => l.year === activeYear);
  const lostOrdersValue = lostOrders.reduce((s, l) => s + Number(l.amount || 0), 0);

  // New Customers in year
  const newCustomersCount = state.customers.filter(
    (c) => c.date_started && c.date_started.startsWith(String(activeYear))
  ).length;

  // Payment alerts summary
  const overdueInvoices = state.invoices.filter(
    (inv) => getInvoiceStatus(inv, state.payments, dueSoonDays, today).status === "Overdue"
  );
  const dueSoonInvoices = state.invoices.filter(
    (inv) => getInvoiceStatus(inv, state.payments, dueSoonDays, today).status === "Due Soon"
  );

  // Monthly & Cumulative charts
  const monthlyChartData = useMemo(() => {
    let cumTarget = 0;
    let cumAch = 0;
    return MONTHS.map((label, i) => {
      const target = monthlyTargets[i] ?? 0;
      const achieved = monthlyAchievedRows[i]?.effective ?? 0;
      cumTarget += target;
      cumAch += achieved;
      return {
        month: label,
        Target: Math.round(target),
        Achieved: Math.round(achieved),
        "Cum. Target": Math.round(cumTarget),
        "Cum. Achieved": Math.round(cumAch),
      };
    });
  }, [monthlyTargets, monthlyAchievedRows]);

  // Top 10 customers by Invoice Date Achieved
  const topCustomers = useMemo(() => {
    const totals = new Map<string, number>();
    for (const inv of state.invoices) {
      if (inv.year !== activeYear) continue;
      totals.set(inv.customer_id, (totals.get(inv.customer_id) || 0) + Number(inv.amount || 0));
    }
    const custMap = new Map(state.customers.map((c) => [c.id, c.name]));
    return Array.from(totals.entries())
      .map(([id, total]) => ({
        name: (custMap.get(id) || "Customer").slice(0, 22),
        fullName: custMap.get(id) || "Customer",
        Achieved: Math.round(total),
      }))
      .sort((a, b) => b.Achieved - a.Achieved)
      .slice(0, 10);
  }, [state.invoices, state.customers, activeYear]);

  // Quote pipeline chart by category
  const pipelineChart = useMemo(() => {
    return state.quote_categories.map((cat) => {
      const list = openQuotes.filter((q) => q.category === cat);
      const val = list.reduce((s, q) => s + Number(q.value || 0), 0);
      const wval = list.reduce(
        (s, q) => s + Number(q.value || 0) * (Number(q.probability || 0) / 100),
        0
      );
      return {
        category: cat,
        Value: Math.round(val),
        Weighted: Math.round(wval),
      };
    });
  }, [state.quote_categories, openQuotes]);

  // Best month & top customer for Key Points
  const bestMonthIdx = monthlyAchievedRows.reduce(
    (best, r, idx) =>
      r.effective > monthlyAchievedRows[best].effective ? idx : best,
    0
  );
  const topCust = topCustomers[0];
  const custTotalSales = topCustomers.reduce((s, c) => s + c.Achieved, 0);
  const weightedCoverPct =
    remainingYear > 0 ? weightedQuoteValue / remainingYear : 1;

  // Upcoming visits
  const upcomingVisits = state.visit_plans
    .filter((v) => v.status === "Planned" && v.planned_date >= today)
    .sort((a, b) => a.planned_date.localeCompare(b.planned_date))
    .slice(0, 4);
  const custNameMap = new Map(state.customers.map((c) => [c.id, c.name]));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Sales Dashboard ${activeYear} — ${state.current_user.name}`}
        subtitle={`Reporting: Jan – ${MONTHS[reportMonth - 1]} ${activeYear} • Auto-calculated from Invoice Date`}
        actions={
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-sm">
            <span className="font-semibold text-slate-600">Report month:</span>
            <select
              value={reportMonth}
              onChange={(e) =>
                updateYearSettings(activeYear, {
                  report_month: Number(e.target.value),
                })
              }
              className="rounded-lg border border-slate-200 bg-amber-50 px-2 py-1 font-bold text-slate-900 focus:outline-none"
            >
              {MONTHS.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {idx + 1} - {m}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* Alert Banner when payments overdue/due soon */}
      {(overdueInvoices.length > 0 || dueSoonInvoices.length > 0 || pastDueOrdersCount > 0) && (
        <div className="flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm text-amber-950">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <strong>Action needed:</strong>{" "}
              {overdueInvoices.length > 0 && (
                <span className="font-semibold text-rose-700">
                  {overdueInvoices.length} overdue invoice(s)
                </span>
              )}
              {overdueInvoices.length > 0 && dueSoonInvoices.length > 0 && " • "}
              {dueSoonInvoices.length > 0 && (
                <span>
                  {dueSoonInvoices.length} due within {dueSoonDays} days
                </span>
              )}
              {(overdueInvoices.length > 0 || dueSoonInvoices.length > 0) &&
                pastDueOrdersCount > 0 &&
                " • "}
              {pastDueOrdersCount > 0 && (
                <span>{pastDueOrdersCount} pending order(s) past date</span>
              )}
            </div>
          </div>
          <Link
            href="/payments"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#17365d] hover:underline"
          >
            Open Payment Follow-up <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Row 1 KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Month Achieved"
          value={formatSAR(monthAchieved)}
          sub={`Target: ${formatSAR(monthTarget)}`}
          tone="navy"
        />
        <StatCard
          label="Month Achieved %"
          value={formatPercent(monthPct)}
          sub={MONTHS[reportMonth - 1]}
          tone={monthPct >= 1 ? "success" : "info"}
        />
        <StatCard
          label="YTD Achieved"
          value={formatSAR(ytdAchieved)}
          sub={`Jan – ${MONTHS[reportMonth - 1]}`}
          tone="info"
        />
        <StatCard
          label="YTD Target"
          value={formatSAR(ytdTarget)}
          sub={`Annual: ${formatSAR(annualTarget)}`}
        />
        <StatCard
          label="YTD Achieved %"
          value={formatPercent(ytdPct)}
          sub={`Gap: ${formatSAR(ytdGap)}`}
          tone={ytdPct >= 1 ? "success" : ytdPct >= 0.7 ? "warning" : "danger"}
        />
      </div>

      {/* Row 2 KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard label="YTD Gap to Target" value={formatSAR(ytdGap)} />
        <StatCard label="Remaining for Year" value={formatSAR(remainingYear)} />
        <StatCard
          label="Needed / Month Left"
          value={formatSAR(neededPerMonthLeft)}
          sub={`${12 - reportMonth} mo. remaining`}
        />
        <StatCard
          label="Average / Month"
          value={formatSAR(avgPerMonth)}
          sub={`Over ${reportMonth} mo.`}
        />
        <StatCard
          label="Year-End at This Pace"
          value={formatSAR(yearEndPace)}
          tone={yearEndPace >= annualTarget ? "success" : "default"}
        />
      </div>

      {/* Row 3 Pipeline & Activity KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Open Quote Value"
          value={formatSAR(openQuoteValue)}
          sub={`${openQuotes.length} active quote(s)`}
          icon={<FileText className="h-4 w-4 text-sky-600" />}
        />
        <StatCard
          label="Weighted Quotes"
          value={formatSAR(weightedQuoteValue)}
          sub={`Covers ${formatPercent(weightedCoverPct)} remaining`}
          tone="info"
        />
        <StatCard
          label="Pending Orders"
          value={formatSAR(pendingOrdersValue)}
          sub={`${pendingOrders.length} open • ${pastDueOrdersCount} late`}
          tone={pastDueOrdersCount > 0 ? "warning" : "default"}
          icon={<PackageCheck className="h-4 w-4 text-amber-600" />}
        />
        <StatCard
          label="Lost Orders"
          value={formatSAR(lostOrdersValue)}
          sub={`${lostOrders.length} lost order(s)`}
          icon={<TrendingDown className="h-4 w-4 text-rose-500" />}
        />
        <StatCard
          label="New Customers"
          value={String(newCustomersCount)}
          sub={`Total accounts: ${state.customers.length}`}
          icon={<Users className="h-4 w-4 text-emerald-600" />}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            Monthly Achieved vs Target (SAR)
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip formatter={(v: number) => formatSAR(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Target" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Achieved" fill="#17365d" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            Cumulative Achieved vs Target (SAR)
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`}
                />
                <Tooltip formatter={(v: number) => formatSAR(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="Cum. Target"
                  stroke="#94a3b8"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="Cum. Achieved"
                  stroke="#0284c7"
                  strokeWidth={3}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            Top 10 Customers (YTD Invoiced)
          </h3>
          {topCustomers.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-xs text-slate-400">
              No invoices recorded yet for {activeYear}.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topCustomers} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 10 }}
                    tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    tick={{ fontSize: 10 }}
                  />
                  <Tooltip formatter={(v: number) => formatSAR(v)} />
                  <Bar dataKey="Achieved" fill="#0284c7" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            Quote Pipeline by Category
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip formatter={(v: number) => formatSAR(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Value" fill="#17365d" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Weighted" fill="#38bdf8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Key Points + Upcoming Visits & Alerts */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-4 sm:p-5 lg:col-span-1">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Key Points</h3>
          <ul className="space-y-2.5 text-xs text-slate-700">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
              <span>
                Year to date: <strong>{formatSAR(ytdAchieved)}</strong> achieved of{" "}
                <strong>{formatSAR(ytdTarget)}</strong> ({formatPercent(ytdPct)}).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
              <span>
                Best month so far: <strong>{MONTHS[bestMonthIdx]}</strong> with{" "}
                <strong>{formatSAR(monthlyAchievedRows[bestMonthIdx]?.effective ?? 0)}</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
              <span>
                Top customer:{" "}
                <strong>{topCust ? topCust.fullName : "None yet"}</strong>{" "}
                {topCust && custTotalSales > 0
                  ? `(${formatPercent(topCust.Achieved / custTotalSales)} of YTD sales)`
                  : ""}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
              <span>
                Weighted quotes cover{" "}
                <strong>{formatPercent(weightedCoverPct)}</strong> of the remaining
                annual target.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <span>
                <strong>{pastDueOrdersCount}</strong> pending order(s) are past
                expected delivery date.
              </span>
            </li>
          </ul>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <CalendarClock className="h-4 w-4 text-sky-600" />
              Upcoming Visits
            </h3>
            <Link href="/visits/plans" className="text-xs font-semibold text-sky-600 hover:underline">
              View all
            </Link>
          </div>
          {upcomingVisits.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No upcoming visits planned yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {upcomingVisits.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-900">
                      {custNameMap.get(v.customer_id) || "Customer"}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {v.planned_date} {v.planned_time} • {v.purpose || v.visit_type}
                    </div>
                  </div>
                  <Badge color={v.priority === "High" ? "red" : "blue"}>
                    {v.visit_type}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Receipt className="h-4 w-4 text-rose-500" />
              Active Alerts ({notifications.length})
            </h3>
            <Link href="/payments" className="text-xs font-semibold text-sky-600 hover:underline">
              Open
            </Link>
          </div>
          {notifications.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              All caught up! No urgent alerts.
            </p>
          ) : (
            <div className="space-y-2">
              {notifications.slice(0, 5).map((n) => (
                <Link
                  key={n.id}
                  href={n.href}
                  className="block rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 hover:bg-slate-100"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-slate-900">
                      {n.title}
                    </span>
                    <Badge
                      color={
                        n.severity === "critical"
                          ? "red"
                          : n.severity === "warning"
                          ? "amber"
                          : "blue"
                      }
                    >
                      {n.severity}
                    </Badge>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {n.subtitle}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Quick Navigation Tiles */}
      {state.customers.length === 0 && (
        <Card className="border-sky-200 bg-sky-50/70 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#17365d]">
                Welcome to Energia CRM System — ready for {activeYear}!
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Your customer database starts completely empty. Add your first
                customer or import an Excel/CSV customer list in seconds.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/customers"
                className="rounded-xl bg-[#17365d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1f477a]"
              >
                Add / Import Customers
              </Link>
              <Link
                href="/settings"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Set Monthly Targets
              </Link>
            </div>
          </div>
          <div className="mt-3 text-[11px] text-slate-500">
            Tip: On iPhone Safari, tap <strong>Share → Add to Home Screen</strong> to install Energia CRM like an app ({formatNumber(annualTarget)} SAR annual target configured for {activeYear}).
          </div>
        </Card>
      )}
    </div>
  );
}
