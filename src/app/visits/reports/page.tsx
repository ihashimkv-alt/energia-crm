"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  MapPin,
  Navigation,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useCRM } from "@/context/CRMContext";
import type { VisitType } from "@/lib/types";
import { ACTION_OPTIONS, VISIT_TYPES, todayISO } from "@/lib/utils";
import { exportRowsToExcel } from "@/lib/excel";
import {
  Badge,
  Button,
  CalendarReminderButtons,
  Card,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  inputCls,
} from "@/components/ui";

function VisitReportsContent() {
  const params = useSearchParams();
  const planId = params.get("plan");
  const {
    state,
    activeYear,
    addVisitReport,
    deleteVisitReport,
    signOffVisitReport,
  } = useCRM();

  const [createOpen, setCreateOpen] = useState(false);
  const [gpsStatus, setGpsStatus] = useState("");
  const [signOffTarget, setSignOffTarget] = useState<string | null>(null);
  const [signForm, setSignForm] = useState({ name: "Manager", comment: "" });

  const [form, setForm] = useState({
    customer_id: state.customers[0]?.id || "",
    visit_plan_id: null as string | null,
    visit_date: todayISO(),
    contact_met: "",
    visit_type: "Sales" as VisitType,
    gps_lat: null as number | null,
    gps_lng: null as number | null,
    gps_label: "",
    discussion: "",
    outcome: "",
    competitor_notes: "",
    next_visit_date: "",
    action_needed: "Call again",
    action_date: "",
  });

  // Pre-fill when converted from a Visit Plan
  useEffect(() => {
    if (!planId) return;
    const vp = state.visit_plans.find((p) => p.id === planId);
    if (vp) {
      setForm((f) => ({
        ...f,
        customer_id: vp.customer_id,
        visit_plan_id: vp.id,
        visit_date: vp.planned_date || todayISO(),
        visit_type: vp.visit_type,
        discussion: vp.purpose || "",
      }));
      setCreateOpen(true);
    }
  }, [planId, state.visit_plans]);

  const custMap = useMemo(
    () => new Map(state.customers.map((c) => [c.id, c])),
    [state.customers]
  );

  const captureGPS = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("Geolocation is not supported on this device/browser.");
      return;
    }
    setGpsStatus("Getting GPS location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setForm((f) => ({
          ...f,
          gps_lat: lat,
          gps_lng: lng,
          gps_label: `${lat}, ${lng}`,
        }));
        setGpsStatus(`Captured (±${Math.round(pos.coords.accuracy)}m)`);
      },
      (err) => {
        setGpsStatus(`Could not capture GPS: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cid = form.customer_id || state.customers[0]?.id;
    if (!cid) return;
    addVisitReport({
      year: Number(form.visit_date.split("-")[0]) || activeYear,
      customer_id: cid,
      visit_plan_id: form.visit_plan_id,
      visit_date: form.visit_date,
      contact_met: form.contact_met.trim(),
      visit_type: form.visit_type,
      gps_lat: form.gps_lat,
      gps_lng: form.gps_lng,
      gps_label: form.gps_label,
      discussion: form.discussion.trim(),
      outcome: form.outcome.trim(),
      competitor_notes: form.competitor_notes.trim(),
      next_visit_date: form.next_visit_date || null,
      action_needed: form.action_needed,
      action_date: form.action_date || null,
      manager_signed_off: false,
      signed_off_by: "",
      signed_off_at: null,
      manager_comment: "",
      owner_name: state.current_user.name,
    });
    setGpsStatus("");
    setForm({
      customer_id: state.customers[0]?.id || "",
      visit_plan_id: null,
      visit_date: todayISO(),
      contact_met: "",
      visit_type: "Sales",
      gps_lat: null,
      gps_lng: null,
      gps_label: "",
      discussion: "",
      outcome: "",
      competitor_notes: "",
      next_visit_date: "",
      action_needed: "Call again",
      action_date: "",
    });
    setCreateOpen(false);
  };

  const handleExport = () => {
    exportRowsToExcel(
      state.daily_visit_reports.map((r) => ({
        Date: r.visit_date,
        Customer: custMap.get(r.customer_id)?.name || "",
        "Visit Type": r.visit_type,
        "Contact Met": r.contact_met,
        "GPS Location": r.gps_label,
        Discussion: r.discussion,
        Outcome: r.outcome,
        "Competitor Notes": r.competitor_notes,
        "Next Visit Date": r.next_visit_date || "",
        "Action Needed": r.action_needed,
        "Action Date": r.action_date || "",
        "Manager Sign-off": r.manager_signed_off
          ? `Signed by ${r.signed_off_by}`
          : "Pending",
      })),
      `Energia-Daily-Visit-Reports-${activeYear}.xlsx`,
      "Visit Reports"
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Daily Visit Reports"
        subtitle="Mobile-friendly field visit log with GPS pin, competitor notes, next action reminders (Google / Apple Calendar), manager sign-off & PDF export"
        actions={
          <>
            {state.daily_visit_reports.length > 0 && (
              <>
                <Button variant="secondary" onClick={handleExport}>
                  <Download className="h-4 w-4" /> Excel
                </Button>
                <Button variant="secondary" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" /> Print / PDF
                </Button>
              </>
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
              <Plus className="h-4 w-4" /> New Visit Report
            </Button>
          </>
        }
      />

      {state.customers.length === 0 ? (
        <EmptyState
          icon={<MapPin className="h-6 w-6" />}
          title="Add customers first"
          description="Create or import customers to log your daily field visits with GPS pin and Calendar reminders."
          action={
            <Link
              href="/customers"
              className="rounded-xl bg-[#17365d] px-4 py-2 text-xs font-semibold text-white"
            >
              Go to Customers
            </Link>
          }
        />
      ) : state.daily_visit_reports.length === 0 ? (
        <EmptyState
          icon={<MapPin className="h-6 w-6" />}
          title="No visit reports logged yet"
          description="Log your first visit on laptop or iPhone — tap 'Capture GPS Pin' right at the customer site."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Log First Visit
            </Button>
          }
        />
      ) : (
        <div className="print-area space-y-4">
          {state.daily_visit_reports.map((r) => {
            const cust = custMap.get(r.customer_id);
            return (
              <Card key={r.id} className="p-4 sm:p-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">
                        {cust?.name || "Customer"}
                      </h3>
                      <Badge color="navy">{r.visit_type}</Badge>
                      {r.manager_signed_off ? (
                        <Badge color="green">
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Signed off ({r.signed_off_by})
                        </Badge>
                      ) : (
                        <Badge color="amber">Pending sign-off</Badge>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Date: <strong>{r.visit_date}</strong>
                      {r.contact_met ? ` • Met: ${r.contact_met}` : ""}
                      {" • "}Salesperson: {r.owner_name}
                    </div>
                  </div>
                  <div className="no-print flex items-center gap-1.5">
                    {!r.manager_signed_off && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setSignOffTarget(r.id);
                          setSignForm({ name: "Manager", comment: "" });
                        }}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" /> Sign Off
                      </Button>
                    )}
                    <button
                      onClick={() => deleteVisitReport(r.id)}
                      className="cursor-pointer rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                      Discussion / Notes
                    </div>
                    <p className="text-slate-700">{r.discussion || "—"}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                      Outcome
                    </div>
                    <p className="text-slate-700">{r.outcome || "—"}</p>
                  </div>
                  <div className="rounded-xl bg-amber-50/70 p-3">
                    <div className="mb-1 text-[10px] font-bold uppercase text-amber-700">
                      Competitor Notes
                    </div>
                    <p className="text-slate-700">{r.competitor_notes || "—"}</p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    {r.gps_lat !== null && r.gps_lng !== null && (
                      <a
                        href={`https://www.google.com/maps?q=${r.gps_lat},${r.gps_lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        GPS: {r.gps_lat}, {r.gps_lng}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {r.next_visit_date && (
                      <span className="text-slate-600">
                        Next visit: <strong>{r.next_visit_date}</strong>
                      </span>
                    )}
                    {r.action_needed && (
                      <span className="rounded-lg bg-sky-50 px-2 py-1 font-semibold text-sky-800">
                        Action: {r.action_needed}
                        {r.action_date ? ` (${r.action_date})` : ""}
                      </span>
                    )}
                  </div>

                  <div className="no-print flex flex-wrap items-center gap-2">
                    {r.action_date && (
                      <CalendarReminderButtons
                        compact
                        title={`${r.action_needed}: ${cust?.name || "Customer"}`}
                        dateISO={r.action_date}
                        location={cust?.address_location || ""}
                        details={`Follow-up from ${r.visit_date} (${r.visit_type}) visit.\n${r.discussion}`}
                      />
                    )}
                    {r.next_visit_date && !r.action_date && (
                      <CalendarReminderButtons
                        compact
                        title={`Next Visit: ${cust?.name || "Customer"}`}
                        dateISO={r.next_visit_date}
                        location={cust?.address_location || ""}
                        details={`Follow-up visit after ${r.visit_date}`}
                      />
                    )}
                  </div>
                </div>

                {r.manager_comment && (
                  <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] text-emerald-900">
                    <strong>Manager comment:</strong> {r.manager_comment}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* New Daily Visit Report Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Daily Visit Report"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Customer" required>
              <select
                value={form.customer_id}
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
            <Field label="Visit Date" required>
              <input
                type="date"
                required
                value={form.visit_date}
                onChange={(e) =>
                  setForm({ ...form, visit_date: e.target.value })
                }
                className={inputCls}
              />
            </Field>
            <Field label="Visit Type" required>
              <select
                value={form.visit_type}
                onChange={(e) =>
                  setForm({ ...form, visit_type: e.target.value as VisitType })
                }
                className={inputCls}
              >
                {VISIT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Contact Met">
              <input
                type="text"
                placeholder="Name / Designation"
                value={form.contact_met}
                onChange={(e) =>
                  setForm({ ...form, contact_met: e.target.value })
                }
                className={inputCls}
              />
            </Field>
          </div>

          {/* One-tap GPS Location Pin (great on iPhone!) */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-emerald-900">
                GPS Location Pin{" "}
                {form.gps_lat !== null && form.gps_lng !== null && (
                  <span className="font-normal text-emerald-700">
                    ({form.gps_lat}, {form.gps_lng})
                  </span>
                )}
              </div>
              <Button type="button" size="sm" variant="success" onClick={captureGPS}>
                <Navigation className="h-3.5 w-3.5" /> Capture GPS Pin
              </Button>
            </div>
            {gpsStatus && (
              <div className="mt-1 text-[11px] text-emerald-800">{gpsStatus}</div>
            )}
          </div>

          <Field label="Discussion / Visit Summary">
            <textarea
              rows={2}
              value={form.discussion}
              onChange={(e) => setForm({ ...form, discussion: e.target.value })}
              className={inputCls}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Outcome">
              <textarea
                rows={2}
                value={form.outcome}
                onChange={(e) => setForm({ ...form, outcome: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Competitor Notes">
              <textarea
                rows={2}
                placeholder="Brands, prices, competitors seen..."
                value={form.competitor_notes}
                onChange={(e) =>
                  setForm({ ...form, competitor_notes: e.target.value })
                }
                className={inputCls}
              />
            </Field>
          </div>

          <div className="grid gap-3 rounded-xl border border-sky-200 bg-sky-50/50 p-3 sm:grid-cols-3">
            <Field label="Action Needed Now">
              <select
                value={form.action_needed}
                onChange={(e) =>
                  setForm({ ...form, action_needed: e.target.value })
                }
                className={inputCls}
              >
                {ACTION_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Action Date" hint="Syncs to Calendar reminder">
              <input
                type="date"
                value={form.action_date}
                onChange={(e) =>
                  setForm({ ...form, action_date: e.target.value })
                }
                className={inputCls}
              />
            </Field>
            <Field label="Next Visit Date">
              <input
                type="date"
                value={form.next_visit_date}
                onChange={(e) =>
                  setForm({ ...form, next_visit_date: e.target.value })
                }
                className={inputCls}
              />
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Visit Report</Button>
          </div>
        </form>
      </Modal>

      {/* Manager Sign-off Modal */}
      <Modal
        open={Boolean(signOffTarget)}
        onClose={() => setSignOffTarget(null)}
        title="Manager Sign-off"
      >
        {signOffTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              signOffVisitReport(
                signOffTarget,
                signForm.name.trim() || "Manager",
                signForm.comment.trim()
              );
              setSignOffTarget(null);
            }}
            className="space-y-3.5"
          >
            <Field label="Manager Name" required>
              <input
                type="text"
                required
                value={signForm.name}
                onChange={(e) =>
                  setSignForm({ ...signForm, name: e.target.value })
                }
                className={inputCls}
              />
            </Field>
            <Field label="Comment / Review Note">
              <textarea
                rows={2}
                value={signForm.comment}
                onChange={(e) =>
                  setSignForm({ ...signForm, comment: e.target.value })
                }
                className={inputCls}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setSignOffTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="success">
                <ShieldCheck className="h-4 w-4" /> Approve & Sign Off
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

export default function VisitReportsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading reports...</div>}>
      <VisitReportsContent />
    </Suspense>
  );
}
