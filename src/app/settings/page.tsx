"use client";

import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  Database,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { useCRM } from "@/context/CRMContext";
import { MONTHS, formatSAR } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  Field,
  PageHeader,
  inputCls,
} from "@/components/ui";

export default function SettingsPage() {
  const {
    state,
    activeYear,
    cloudConnected,
    addFiscalYear,
    updateYearSettings,
    setMonthlyTarget,
    applyTargetToAllMonths,
    addQuoteCategory,
    exportBackupJSON,
    importBackupJSON,
    resetAllData,
  } = useCRM();

  const fy = state.fiscal_years.find((f) => f.year === activeYear) ?? {
    year: activeYear,
    is_active: true,
    report_month: 1,
    due_soon_days: 7,
  };

  const [bulkAmount, setBulkAmount] = useState("1000000");
  const [newYear, setNewYear] = useState(String(activeYear + 1));
  const [newCategory, setNewCategory] = useState("");
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const monthValues = MONTHS.map((_, idx) => {
    const t = state.monthly_targets.find(
      (x) => x.year === activeYear && x.month === idx + 1
    );
    return t ? Number(t.target_amount) : 1000000;
  });
  const annualTotal = monthValues.reduce((s, v) => s + v, 0);

  const flash = (msg: string) => {
    setMessage(msg);
    setTimeout(() => setMessage(""), 3500);
  };

  const handleDownloadBackup = () => {
    const json = exportBackupJSON();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `energia-crm-backup-${activeYear}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash("Backup downloaded.");
  };

  const handleRestore = async (file: File) => {
    const text = await file.text();
    const ok = importBackupJSON(text);
    flash(ok ? "Backup restored successfully." : "Invalid backup JSON file.");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Targets"
        subtitle={`Configure individual monthly targets (Jan–Dec), years, alerts, and team setup for ${activeYear}`}
      />

      {message && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          {message}
        </div>
      )}

      {/* Monthly Targets (Individually Editable Jan-Dec) */}
      <Card className="p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Monthly Sales Targets — {activeYear} ({state.current_user.name})
            </h2>
            <p className="text-xs text-slate-500">
              Edit any month individually. Annual Target auto-sums:{" "}
              <strong className="text-[#17365d]">{formatSAR(annualTotal)}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-40">
              <Field label="Apply same to all 12 mo.">
                <input
                  type="number"
                  value={bulkAmount}
                  onChange={(e) => setBulkAmount(e.target.value)}
                  className={inputCls}
                />
              </Field>
            </div>
            <Button
              variant="secondary"
              onClick={() => {
                applyTargetToAllMonths(activeYear, Number(bulkAmount) || 0);
                flash(`Applied ${formatSAR(Number(bulkAmount) || 0)} to all 12 months.`);
              }}
            >
              Apply to all 12 months
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {MONTHS.map((m, idx) => (
            <Field key={m} label={`${m} ${activeYear} (SAR)`}>
              <input
                type="number"
                value={monthValues[idx]}
                onChange={(e) =>
                  setMonthlyTarget(
                    activeYear,
                    idx + 1,
                    Math.max(0, Number(e.target.value) || 0)
                  )
                }
                className={inputCls}
              />
            </Field>
          ))}
        </div>
      </Card>

      {/* Fiscal Year & Notification Preferences */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Fiscal Years & Carry-Forward
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Add next year (e.g., 2028) anytime. All customers carry forward while
            previous years stay intact for history.
          </p>
          <div className="mb-4 flex flex-wrap gap-2">
            {state.fiscal_years.map((f) => (
              <Badge
                key={f.year}
                color={f.year === activeYear ? "navy" : "slate"}
              >
                {f.year} {f.year === activeYear ? "(Viewing)" : ""}
              </Badge>
            ))}
          </div>
          <div className="flex items-end gap-2">
            <div className="w-32">
              <Field label="Add Year">
                <input
                  type="number"
                  value={newYear}
                  onChange={(e) => setNewYear(e.target.value)}
                  className={inputCls}
                />
              </Field>
            </div>
            <Button
              onClick={() => {
                const y = Number(newYear);
                if (y >= 2024 && y <= 2100) {
                  addFiscalYear(y);
                  setNewYear(String(y + 1));
                  flash(`Year ${y} added and selected.`);
                }
              }}
            >
              <Plus className="h-4 w-4" /> Add Year
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Alerts & Reporting Options ({activeYear})
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Active Report Month">
              <select
                value={fy.report_month}
                onChange={(e) =>
                  updateYearSettings(activeYear, {
                    report_month: Number(e.target.value),
                  })
                }
                className={inputCls}
              >
                {MONTHS.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {idx + 1} - {m}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Payment 'Due Soon' Alert (Days)"
              hint="Triggers in-app bell notification"
            >
              <input
                type="number"
                min={1}
                max={60}
                value={fy.due_soon_days}
                onChange={(e) =>
                  updateYearSettings(activeYear, {
                    due_soon_days: Math.max(1, Number(e.target.value) || 7),
                  })
                }
                className={inputCls}
              />
            </Field>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              Quote Categories
            </h3>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {state.quote_categories.map((c) => (
                <Badge key={c} color="blue">
                  {c}
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Add category (e.g. Spare Parts)"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className={inputCls}
              />
              <Button
                variant="secondary"
                onClick={() => {
                  addQuoteCategory(newCategory);
                  setNewCategory("");
                  flash("Category added.");
                }}
              >
                Add
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Cloud Connection & Backups */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-2 flex items-center gap-2">
            <Database className="h-5 w-5 text-[#17365d]" />
            <h2 className="text-base font-bold text-slate-900">
              Supabase Cloud Connection
            </h2>
          </div>
          <p className="text-xs text-slate-600">
            Status:{" "}
            <Badge color={cloudConnected ? "green" : "amber"}>
              {cloudConnected ? "Connected" : "Local Preview Mode"}
            </Badge>
          </p>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs text-slate-600">
            <li>Create a free project at <strong>supabase.com</strong>.</li>
            <li>
              Open <strong>SQL Editor</strong> and run{" "}
              <code className="rounded bg-slate-100 px-1">supabase/schema.sql</code>.
            </li>
            <li>
              Copy your Project URL &amp; Anon Key into{" "}
              <code className="rounded bg-slate-100 px-1">.env.local</code> (and Vercel
              Environment Variables) as{" "}
              <code className="rounded bg-slate-100 px-1">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
              and{" "}
              <code className="rounded bg-slate-100 px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.
            </li>
            <li>Team roles (<code>admin</code>, <code>manager</code>, <code>sales</code>) are built into the schema when you invite your team later.</li>
          </ol>
        </Card>

        <Card className="p-5">
          <h2 className="mb-2 text-base font-bold text-slate-900">
            Backup, Restore & Reset
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Export a full JSON backup anytime or move data between devices.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={handleDownloadBackup}>
              <Download className="h-4 w-4" /> Download Backup (JSON)
            </Button>
            <Button
              variant="secondary"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-4 w-4" /> Restore Backup
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleRestore(f);
                e.target.value = "";
              }}
            />
            <Button
              variant="danger"
              onClick={() => {
                if (
                  window.confirm(
                    "Clear all local CRM data and start fresh with empty 2027?"
                  )
                ) {
                  resetAllData();
                  flash("Reset complete.");
                }
              }}
            >
              <RotateCcw className="h-4 w-4" /> Reset All Data
            </Button>
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
            <Trash2 className="h-3.5 w-3.5 shrink-0" />
            Current local records: {state.customers.length} customers •{" "}
            {state.quotes.length} quotes • {state.orders.length} orders •{" "}
            {state.invoices.length} invoices
          </div>
        </Card>
      </div>
    </div>
  );
}
