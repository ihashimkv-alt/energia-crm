"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Boxes,
  CalendarClock,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  MapPin,
  Menu,
  Network,
  PackageCheck,
  Receipt,
  Settings,
  TrendingDown,
  Users,
  X,
  Zap,
} from "lucide-react";
import { useCRM } from "@/context/CRMContext";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/analysis", label: "Analysis", icon: BarChart3 },
  { href: "/forecast", label: "Forecast", icon: FileSpreadsheet },
  { href: "/materials", label: "Material Forecast", icon: Boxes },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/mapping", label: "Customer Mapping", icon: Network },
  { href: "/visits/plans", label: "Visit Plans", icon: CalendarClock },
  { href: "/visits/reports", label: "Daily Visit Report", icon: MapPin },
  { href: "/quotes", label: "Quotes", icon: FileText },
  { href: "/orders", label: "Pending Orders", icon: PackageCheck },
  { href: "/payments", label: "Invoices & Payments", icon: Receipt },
  { href: "/lost-orders", label: "Lost Orders", icon: TrendingDown },
  { href: "/settings", label: "Settings", icon: Settings },
];

const MOBILE_BOTTOM_NAV = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/visits/reports", label: "Visits", icon: MapPin },
  { href: "/payments", label: "Payments", icon: Receipt },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    state,
    activeYear,
    setActiveYear,
    cloudConnected,
    notifications,
    unreadCount,
    markNotificationsRead,
  } = useCRM();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="min-h-screen bg-[#f4f7fb]">
      {/* Desktop Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-[#17365d] text-white lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-4">
          <div className="flex h-10 items-center justify-center rounded-xl bg-white px-2.5 shadow-sm">
            <img
              src="/energia-logo.png"
              alt="Energia Weld"
              className="h-7 w-auto object-contain"
            />
          </div>
          <div className="leading-tight">
            <div className="text-xs font-bold tracking-tight text-white">CRM System</div>
            <div className="text-[10px] text-sky-200/80">Sales & Field</div>
          </div>
        </div>

        <nav className="grid-scroll flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition",
                  active
                    ? "bg-white text-[#17365d] shadow-sm"
                    : "text-slate-200 hover:bg-white/10 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 px-4 py-3 text-xs text-slate-300">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white">
              {state.current_user.name}
            </span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-sky-200">
              {state.current_user.role}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-300/90">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                cloudConnected ? "bg-emerald-400" : "bg-amber-400"
              )}
            />
            {cloudConnected ? "Supabase Cloud" : "Local Preview Mode"}
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Over Menu */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-[#17365d] text-white shadow-2xl">
            <div className="pt-safe flex h-16 items-center justify-between border-b border-white/10 px-4">
              <div className="flex items-center gap-2">
                <div className="flex h-9 items-center justify-center rounded-lg bg-white px-2">
                  <img
                    src="/energia-logo.png"
                    alt="Energia Weld"
                    className="h-6 w-auto object-contain"
                  />
                </div>
                <span className="text-xs font-bold text-white">CRM</span>
              </div>
              <button
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-white/80 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                      active
                        ? "bg-white text-[#17365d]"
                        : "text-slate-100 hover:bg-white/10"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="pb-safe border-t border-white/10 px-4 py-3 text-xs text-slate-300">
              {state.current_user.name} •{" "}
              {cloudConnected ? "Cloud Connected" : "Local Preview"}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Top Bar */}
        <header className="no-print pt-safe sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setDrawerOpen(true)}
                className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <Link
                href="/"
                className="flex items-center gap-2 text-sm font-bold text-[#17365d] lg:hidden"
              >
                <img
                  src="/energia-logo.png"
                  alt="Energia Weld"
                  className="h-6 w-auto object-contain"
                />
                <span className="text-xs font-bold text-[#17365d]">CRM</span>
              </Link>
              <div className="hidden items-center gap-2 text-xs text-slate-500 lg:flex">
                <ClipboardList className="h-4 w-4 text-[#17365d]" />
                <span className="font-semibold text-slate-800">
                  Energia CRM System
                </span>
                <span>•</span>
                <span>SAR</span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {/* Year Selector */}
              <select
                value={activeYear}
                onChange={(e) => setActiveYear(Number(e.target.value))}
                className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-[#17365d] focus:border-sky-500 focus:outline-none"
                aria-label="Select year"
              >
                {state.fiscal_years.map((fy) => (
                  <option key={fy.year} value={fy.year}>
                    {fy.year}
                  </option>
                ))}
              </select>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  onClick={() => {
                    const next = !notifOpen;
                    setNotifOpen(next);
                    if (next) markNotificationsRead();
                  }}
                  className="relative cursor-pointer rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setNotifOpen(false)}
                    />
                    <div className="absolute right-0 z-40 mt-2 w-80 max-w-[90vw] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
                        <span className="text-xs font-bold text-slate-800">
                          Alerts & Reminders ({notifications.length})
                        </span>
                        <button
                          onClick={() => setNotifOpen(false)}
                          className="text-xs text-slate-500 hover:text-slate-800"
                        >
                          Close
                        </button>
                      </div>
                      <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <div className="px-4 py-6 text-center text-xs text-slate-500">
                            No overdue payments, due alerts, or urgent actions right now.
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <Link
                              key={n.id}
                              href={n.href}
                              onClick={() => setNotifOpen(false)}
                              className="flex items-start gap-2.5 px-4 py-3 hover:bg-slate-50"
                            >
                              <AlertTriangle
                                className={cn(
                                  "mt-0.5 h-4 w-4 shrink-0",
                                  n.severity === "critical"
                                    ? "text-rose-600"
                                    : n.severity === "warning"
                                    ? "text-amber-500"
                                    : "text-sky-500"
                                )}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-xs font-semibold text-slate-900">
                                  {n.title}
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-500">
                                  {n.subtitle}
                                </div>
                              </div>
                            </Link>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {!cloudConnected && (
            <div className="border-t border-amber-200 bg-amber-50 px-4 py-1 text-center text-[11px] text-amber-900">
              <strong>Local Preview Mode:</strong> Data is saved on this device. Connect{" "}
              <Link href="/settings" className="underline font-semibold">
                Supabase in Settings / .env.local
              </Link>{" "}
              to sync live across laptop & iPhone.
            </div>
          )}
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 pb-24 sm:px-6 lg:pb-8">
          {children}
        </main>

        {/* iPhone / Mobile Bottom Navigation */}
        <nav className="no-print pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden">
          <div className="grid grid-cols-5">
            {MOBILE_BOTTOM_NAV.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex flex-col items-center justify-center py-2 text-[10px] font-semibold",
                    active ? "text-[#17365d]" : "text-slate-500"
                  )}
                >
                  <Icon className={cn("mb-0.5 h-5 w-5", active && "text-sky-600")} />
                  {item.label}
                </Link>
              );
            })}
            <button
              onClick={() => setDrawerOpen(true)}
              className="flex flex-col items-center justify-center py-2 text-[10px] font-semibold text-slate-500"
            >
              <Menu className="mb-0.5 h-5 w-5" />
              More
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
