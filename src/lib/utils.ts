import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { PaymentTerms } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const PAYMENT_TERMS_OPTIONS: PaymentTerms[] = [
  "Cash",
  "30 days",
  "60 days",
  "90 days",
];

export const VISIT_TYPES = ["Sales", "Collection", "Technical", "Delivery"] as const;
export const VISIT_PRIORITIES = ["Low", "Normal", "High"] as const;
export const VISIT_STATUSES = ["Planned", "Completed", "Rescheduled", "Cancelled"] as const;
export const QUOTE_STATUSES = [
  "Active",
  "Under Negotiation",
  "Follow-up",
  "Won",
  "Lost",
  "On Hold",
] as const;
export const ACTION_OPTIONS = [
  "Call again",
  "Email",
  "Cold call",
  "Visit again",
  "Send quote",
  "Payment follow-up",
  "Other",
] as const;
export const MATERIAL_UNITS = ["kg", "box", "pcs", "pkt", "roll", "set", "drum", "ltr", "m"] as const;

export function formatSAR(amount: number, decimals = 0): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `SAR ${safe.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatNumber(amount: number, decimals = 0): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return safe.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatPercent(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return "0.0%";
  return `${(value * 100).toFixed(decimals)}%`;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysISO(dateISO: string, days: number): string {
  const d = new Date(`${dateISO}T00:00:00`);
  if (Number.isNaN(d.getTime())) return todayISO();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function daysBetweenISO(fromISO: string, toISO: string): number {
  const a = new Date(`${fromISO}T00:00:00`).getTime();
  const b = new Date(`${toISO}T00:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

export function paymentTermsToDays(terms: PaymentTerms): number {
  switch (terms) {
    case "Cash":
      return 0;
    case "30 days":
      return 30;
    case "60 days":
      return 60;
    case "90 days":
      return 90;
    default:
      return 30;
  }
}

export function getMonthFromISO(dateISO: string): number {
  if (!dateISO) return 1;
  const parts = dateISO.split("-");
  const m = Number(parts[1]);
  return m >= 1 && m <= 12 ? m : 1;
}

export function getYearFromISO(dateISO: string): number {
  if (!dateISO) return 2027;
  return Number(dateISO.split("-")[0]) || 2027;
}

export function uid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Option A — Zero-setup Google Calendar event URL (opens pre-filled event in browser / app)
 */
export function buildGoogleCalendarUrl(opts: {
  title: string;
  dateISO: string; // YYYY-MM-DD
  time?: string; // HH:MM optional
  details?: string;
  location?: string;
}): string {
  const cleanDate = opts.dateISO.replace(/-/g, "");
  let dates = "";
  if (opts.time && /^\d{2}:\d{2}$/.test(opts.time)) {
    const [hh, mm] = opts.time.split(":").map(Number);
    const start = `${cleanDate}T${String(hh).padStart(2, "0")}${String(mm).padStart(2, "0")}00`;
    const endHour = (hh + 1) % 24;
    const endDate = hh + 1 >= 24 ? addDaysISO(opts.dateISO, 1).replace(/-/g, "") : cleanDate;
    const end = `${endDate}T${String(endHour).padStart(2, "0")}${String(mm).padStart(2, "0")}00`;
    dates = `${start}/${end}`;
  } else {
    const nextDay = addDaysISO(opts.dateISO, 1).replace(/-/g, "");
    dates = `${cleanDate}/${nextDay}`;
  }
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: opts.title,
    dates,
    details: opts.details || "",
    location: opts.location || "",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Downloads an .ics file compatible with iPhone Apple Calendar, Outlook & Google Calendar
 * Includes a VALARM reminder 1 day (1440 min) before the event.
 */
export function downloadICS(opts: {
  title: string;
  dateISO: string;
  time?: string;
  details?: string;
  location?: string;
  reminderMinutesBefore?: number;
}) {
  const cleanDate = opts.dateISO.replace(/-/g, "");
  const isTimed = opts.time && /^\d{2}:\d{2}$/.test(opts.time);
  const dtStamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

  let dtStart = `DTSTART;VALUE=DATE:${cleanDate}`;
  let dtEnd = `DTEND;VALUE=DATE:${addDaysISO(opts.dateISO, 1).replace(/-/g, "")}`;
  if (isTimed && opts.time) {
    const [hh, mm] = opts.time.split(":").map(Number);
    dtStart = `DTSTART:${cleanDate}T${String(hh).padStart(2, "0")}${String(mm).padStart(2, "0")}00`;
    const endDate = hh + 1 >= 24 ? addDaysISO(opts.dateISO, 1).replace(/-/g, "") : cleanDate;
    dtEnd = `DTEND:${endDate}T${String((hh + 1) % 24).padStart(2, "0")}${String(mm).padStart(2, "0")}00`;
  }

  const escapeICS = (s: string) =>
    s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");

  const reminder = opts.reminderMinutesBefore ?? 1440; // default 1 day before
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Energia CRM System//EN",
    "BEGIN:VEVENT",
    `UID:${uid()}@energiacrm`,
    `DTSTAMP:${dtStamp}`,
    dtStart,
    dtEnd,
    `SUMMARY:${escapeICS(opts.title)}`,
    `DESCRIPTION:${escapeICS(opts.details || "")}`,
    `LOCATION:${escapeICS(opts.location || "")}`,
    "BEGIN:VALARM",
    `TRIGGER:-PT${reminder}M`,
    "ACTION:DISPLAY",
    `DESCRIPTION:Reminder: ${escapeICS(opts.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${opts.title.replace(/[^a-zA-Z0-9-_]+/g, "_")}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Split a material forecast quantity evenly across [start_month, end_month]
 * Per user requirement: "total split across the range"
 */
export function getMonthlyMaterialSplit(
  quantity: number,
  startMonth: number,
  endMonth: number
): number[] {
  const arr = new Array(12).fill(0);
  const s = Math.max(1, Math.min(12, startMonth));
  const e = Math.max(s, Math.min(12, endMonth));
  const span = e - s + 1;
  const perMonth = quantity / span;
  for (let m = s; m <= e; m++) {
    arr[m - 1] = perMonth;
  }
  return arr;
}
