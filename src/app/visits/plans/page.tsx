"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRightCircle,
  CalendarClock,
  Plus,
  Trash2,
} from "lucide-react";
import { useCRM } from "@/context/CRMContext";
import type { VisitPriority, VisitStatus, VisitType } from "@/lib/types";
import {
  VISIT_PRIORITIES,
  VISIT_STATUSES,
  VISIT_TYPES,
  todayISO,
} from "@/lib/utils";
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

export default function VisitPlansPage() {
  const router = useRouter();
  const {
    state,
    activeYear,
    addVisitPlan,
    updateVisitPlan,
    deleteVisitPlan,
  } = useCRM();

  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    customer_id: state.customers[0]?.id || "",
    planned_date: todayISO(),
    planned_time: "10:00",
    visit_type: "Sales" as VisitType,
    purpose: "",
    priority: "Normal" as VisitPriority,
  });

  const custMap = useMemo(
    () => new Map(state.customers.map((c) => [c.id, c])),
    [state.customers]
  );

  const list = useMemo(() => {
    return state.visit_plans
      .filter((v) =>
        statusFilter === "All" ? true : v.status === statusFilter
      )
      .sort((a, b) => a.planned_date.localeCompare(b.planned_date));
  }, [state.visit_plans, statusFilter]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cid = form.customer_id || state.customers[0]?.id;
    if (!cid) return;
    addVisitPlan({
      year: Number(form.planned_date.split("-")[0]) || activeYear,
      customer_id: cid,
      planned_date: form.planned_date,
      planned_time: form.planned_time,
      visit_type: form.visit_type,
      purpose: form.purpose.trim(),
      priority: form.priority,
      status: "Planned",
      owner_name: state.current_user.name,
    });
    setForm({ ...form, purpose: "" });
    setCreateOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customer Visit Plans"
        subtitle="Schedule upcoming visits, send reminders to Google / Apple Calendar, and convert in one click to a Daily Visit Report"
        actions={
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
            <Plus className="h-4 w-4" /> Plan Visit
          </Button>
        }
      />

      {state.customers.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-6 w-6" />}
          title="Add customers first"
          description="Create or import customers before scheduling visit plans."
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
          <div className="flex flex-wrap gap-1.5">
            {["All", ...VISIT_STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold ${
                  statusFilter === st
                    ? "border-[#17365d] bg-[#17365d] text-white"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {list.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="h-6 w-6" />}
              title="No visit plans yet"
              description="Schedule your upcoming customer visits so you can sync reminders to your iPhone Calendar or Google Calendar."
              action={
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" /> Plan First Visit
                </Button>
              }
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {list.map((vp) => {
                const cust = custMap.get(vp.customer_id);
                return (
                  <Card key={vp.id} className="flex flex-col justify-between p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {cust?.name || "Customer"}
                          </h3>
                          <div className="mt-0.5 text-xs text-slate-500">
                            {vp.planned_date}
                            {vp.planned_time ? ` at ${vp.planned_time}` : ""}
                          </div>
                        </div>
                        <Badge
                          color={
                            vp.priority === "High"
                              ? "red"
                              : vp.priority === "Low"
                              ? "slate"
                              : "blue"
                          }
                        >
                          {vp.priority}
                        </Badge>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        <Badge color="navy">{vp.visit_type}</Badge>
                        <select
                          value={vp.status}
                          onChange={(e) =>
                            updateVisitPlan(vp.id, {
                              status: e.target.value as VisitStatus,
                            })
                          }
                          className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold"
                        >
                          {VISIT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>

                      {vp.purpose && (
                        <p className="mt-2 text-xs text-slate-600">{vp.purpose}</p>
                      )}
                    </div>

                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                      <CalendarReminderButtons
                        compact
                        title={`Visit: ${cust?.name || "Customer"} (${vp.visit_type})`}
                        dateISO={vp.planned_date}
                        time={vp.planned_time}
                        location={cust?.address_location || ""}
                        details={vp.purpose || `Planned ${vp.visit_type} visit`}
                      />
                      <div className="flex items-center justify-between gap-2">
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() =>
                            router.push(`/visits/reports?plan=${vp.id}`)
                          }
                        >
                          <ArrowRightCircle className="h-3.5 w-3.5" /> Log Visit Report
                        </Button>
                        <button
                          onClick={() => deleteVisitPlan(vp.id)}
                          className="cursor-pointer rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule Customer Visit"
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
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Planned Date" required>
              <input
                type="date"
                required
                value={form.planned_date}
                onChange={(e) =>
                  setForm({ ...form, planned_date: e.target.value })
                }
                className={inputCls}
              />
            </Field>
            <Field label="Time">
              <input
                type="time"
                value={form.planned_time}
                onChange={(e) =>
                  setForm({ ...form, planned_time: e.target.value })
                }
                className={inputCls}
              />
            </Field>
            <Field label="Visit Type">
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
            <Field label="Priority">
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm({
                    ...form,
                    priority: e.target.value as VisitPriority,
                  })
                }
                className={inputCls}
              >
                {VISIT_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Purpose / Agenda">
            <textarea
              rows={2}
              placeholder="e.g. Discuss Q1 consumable order, collect overdue payment..."
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              className={inputCls}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Plan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
