"use client";

import React from "react";
import { CalendarPlus, Download, X } from "lucide-react";
import { buildGoogleCalendarUrl, cn, downloadICS } from "@/lib/utils";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-slate-200 bg-white shadow-sm",
        className
      )}
    >
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  tone = "default",
  icon,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "navy" | "success" | "warning" | "danger" | "info";
  icon?: React.ReactNode;
}) {
  const toneStyles: Record<string, string> = {
    default: "bg-white border-slate-200 text-slate-900",
    navy: "bg-[#17365d] border-[#17365d] text-white",
    success: "bg-emerald-50 border-emerald-200 text-emerald-950",
    warning: "bg-amber-50 border-amber-200 text-amber-950",
    danger: "bg-rose-50 border-rose-200 text-rose-950",
    info: "bg-sky-50 border-sky-200 text-sky-950",
  };
  const labelStyle = tone === "navy" ? "text-sky-200" : "text-slate-500";
  const subStyle = tone === "navy" ? "text-slate-200" : "text-slate-500";

  return (
    <div
      className={cn(
        "rounded-2xl border p-4 shadow-sm transition-shadow hover:shadow-md",
        toneStyles[tone]
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={cn("text-[11px] font-semibold uppercase tracking-wide", labelStyle)}>
          {label}
        </span>
        {icon && <span className="opacity-80">{icon}</span>}
      </div>
      <div className="mt-1.5 text-lg font-bold tracking-tight sm:text-xl">
        {value}
      </div>
      {sub && <div className={cn("mt-1 text-xs", subStyle)}>{sub}</div>}
    </div>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "success";
  size?: "sm" | "md" | "lg";
}) {
  const variants = {
    primary:
      "bg-[#17365d] text-white hover:bg-[#1f477a] border border-transparent shadow-sm",
    secondary:
      "bg-white text-slate-700 hover:bg-slate-50 border border-slate-300 shadow-sm",
    ghost: "bg-transparent text-slate-600 hover:bg-slate-100 border border-transparent",
    danger:
      "bg-rose-600 text-white hover:bg-rose-700 border border-transparent shadow-sm",
    success:
      "bg-emerald-600 text-white hover:bg-emerald-700 border border-transparent shadow-sm",
  };
  const sizes = {
    sm: "px-2.5 py-1.5 text-xs",
    md: "px-3.5 py-2 text-sm",
    lg: "px-4 py-2.5 text-sm font-semibold",
  };
  return (
    <button
      {...props}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        sizes[size],
        className
      )}
    >
      {children}
    </button>
  );
}

export function Badge({
  children,
  color = "slate",
}: {
  children: React.ReactNode;
  color?: "slate" | "blue" | "green" | "amber" | "red" | "purple" | "navy";
}) {
  const map = {
    slate: "bg-slate-100 text-slate-700 border-slate-200",
    blue: "bg-sky-50 text-sky-700 border-sky-200",
    green: "bg-emerald-50 text-emerald-700 border-emerald-200",
    amber: "bg-amber-50 text-amber-800 border-amber-200",
    red: "bg-rose-50 text-rose-700 border-rose-200",
    purple: "bg-purple-50 text-purple-700 border-purple-200",
    navy: "bg-[#17365d]/10 text-[#17365d] border-[#17365d]/20",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold",
        map[color]
      )}
    >
      {children}
    </span>
  );
}

export function Field({
  label,
  required,
  children,
  hint,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-slate-700">
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0284c7] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20";

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div
        className={cn(
          "max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl",
          maxWidth
        )}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function CalendarReminderButtons({
  title,
  dateISO,
  time,
  details,
  location,
  compact = false,
}: {
  title: string;
  dateISO: string;
  time?: string;
  details?: string;
  location?: string;
  compact?: boolean;
}) {
  const gcalUrl = buildGoogleCalendarUrl({
    title,
    dateISO,
    time,
    details,
    location,
  });

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <a
        href={gcalUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100"
        title="Add reminder to Google Calendar"
      >
        <CalendarPlus className="h-3.5 w-3.5" />
        {compact ? "GCal" : "Google Calendar"}
      </a>
      <button
        type="button"
        onClick={() =>
          downloadICS({
            title,
            dateISO,
            time,
            details,
            location,
            reminderMinutesBefore: 1440,
          })
        }
        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
        title="Download .ics for iPhone Apple Calendar (1-day alert)"
      >
        <Download className="h-3.5 w-3.5" />
        {compact ? ".ics" : "Apple Calendar (.ics)"}
      </button>
    </div>
  );
}
