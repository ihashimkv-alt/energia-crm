"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Cpu,
  Droplets,
  Mail,
  MessageCircle,
  Network,
  Phone,
  Plus,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import { useCRM } from "@/context/CRMContext";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  inputCls,
} from "@/components/ui";

function MappingContent() {
  const params = useSearchParams();
  const initialId = params.get("customer") || "";
  const {
    state,
    addContact,
    deleteContact,
    addConsumable,
    deleteConsumable,
    addMachine,
    deleteMachine,
  } = useCRM();

  const [selectedId, setSelectedId] = useState(
    initialId || state.customers[0]?.id || ""
  );

  useEffect(() => {
    if (initialId && state.customers.some((c) => c.id === initialId)) {
      setSelectedId(initialId);
    } else if (!selectedId && state.customers.length > 0) {
      setSelectedId(state.customers[0].id);
    }
  }, [initialId, selectedId, state.customers]);

  const customer = state.customers.find((c) => c.id === selectedId);
  const contacts = state.customer_contacts.filter(
    (c) => c.customer_id === selectedId
  );
  const consumables = state.customer_consumables.filter(
    (c) => c.customer_id === selectedId
  );
  const machines = state.customer_machines.filter(
    (m) => m.customer_id === selectedId
  );

  // Add forms
  const [ctForm, setCtForm] = useState({
    department: "",
    contact_name: "",
    designation: "",
    phone: "",
    whatsapp: "",
    email: "",
  });
  const [consForm, setConsForm] = useState({ item_name: "", brand: "", notes: "" });
  const [machForm, setMachForm] = useState({ machine_name: "", brand: "", notes: "" });

  if (state.customers.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Customer-Wise Mapping"
          subtitle="Track consumables (with brand), machines (with brand), and all departments & contacts per customer"
        />
        <EmptyState
          icon={<Network className="h-6 w-6" />}
          title="Add a customer first"
          description="Once you add or import customers, you can map their consumables, machines, departments, and contact persons here."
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
        title="Customer-Wise Mapping"
        subtitle="Consumables & brand, machines & brand, and departments with contact persons & designations"
        actions={
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="min-w-[240px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-[#17365d]"
          >
            {state.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.is_important ? "★ " : ""}
                {c.name}
              </option>
            ))}
          </select>
        }
      />

      {customer && (
        <>
          <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {customer.is_important && (
                  <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                )}
                <h2 className="text-base font-bold text-slate-900">
                  {customer.name}
                </h2>
                <Badge color="blue">{customer.payment_terms}</Badge>
              </div>
              <span className="text-xs text-slate-500">
                {customer.address_location || "No address recorded"}
              </span>
            </div>
          </Card>

          <div className="grid gap-5 xl:grid-cols-2">
            {/* Consumables Used */}
            <Card className="p-5">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                <Droplets className="h-4 w-4 text-sky-600" />
                Consumables Used ({consumables.length})
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!consForm.item_name.trim()) return;
                  addConsumable({
                    customer_id: customer.id,
                    item_name: consForm.item_name.trim(),
                    brand: consForm.brand.trim(),
                    notes: consForm.notes.trim(),
                  });
                  setConsForm({ item_name: "", brand: "", notes: "" });
                }}
                className="mb-4 grid gap-2 sm:grid-cols-3"
              >
                <input
                  type="text"
                  required
                  placeholder="Consumable item"
                  value={consForm.item_name}
                  onChange={(e) =>
                    setConsForm({ ...consForm, item_name: e.target.value })
                  }
                  className={inputCls}
                />
                <input
                  type="text"
                  placeholder="Brand (e.g. ESAB)"
                  value={consForm.brand}
                  onChange={(e) =>
                    setConsForm({ ...consForm, brand: e.target.value })
                  }
                  className={inputCls}
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Notes"
                    value={consForm.notes}
                    onChange={(e) =>
                      setConsForm({ ...consForm, notes: e.target.value })
                    }
                    className={inputCls}
                  />
                  <Button type="submit" size="sm">
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </form>
              {consumables.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No consumables mapped yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {consumables.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">
                          {item.item_name}
                        </span>
                        {item.brand && (
                          <span className="ml-2">
                            <Badge color="blue">{item.brand}</Badge>
                          </span>
                        )}
                        {item.notes && (
                          <div className="text-[11px] text-slate-500">
                            {item.notes}
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => deleteConsumable(item.id)}
                        className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Machines Used */}
            <Card className="p-5">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                <Cpu className="h-4 w-4 text-indigo-600" />
                Machines Used ({machines.length})
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!machForm.machine_name.trim()) return;
                  addMachine({
                    customer_id: customer.id,
                    machine_name: machForm.machine_name.trim(),
                    brand: machForm.brand.trim(),
                    notes: machForm.notes.trim(),
                  });
                  setMachForm({ machine_name: "", brand: "", notes: "" });
                }}
                className="mb-4 grid gap-2 sm:grid-cols-3"
              >
                <input
                  type="text"
                  required
                  placeholder="Machine / Model"
                  value={machForm.machine_name}
                  onChange={(e) =>
                    setMachForm({ ...machForm, machine_name: e.target.value })
                  }
                  className={inputCls}
                />
                <input
                  type="text"
                  placeholder="Brand (e.g. Lincoln)"
                  value={machForm.brand}
                  onChange={(e) =>
                    setMachForm({ ...machForm, brand: e.target.value })
                  }
                  className={inputCls}
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Qty / Notes"
                    value={machForm.notes}
                    onChange={(e) =>
                      setMachForm({ ...machForm, notes: e.target.value })
                    }
                    className={inputCls}
                  />
                  <Button type="submit" size="sm">
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </form>
              {machines.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No machines mapped yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {machines.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">
                          {m.machine_name}
                        </span>
                        {m.brand && (
                          <span className="ml-2">
                            <Badge color="purple">{m.brand}</Badge>
                          </span>
                        )}
                        {m.notes && (
                          <div className="text-[11px] text-slate-500">
                            {m.notes}
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => deleteMachine(m.id)}
                        className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Departments & Contacts */}
          <Card className="p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <Users className="h-4 w-4 text-emerald-600" />
              All Departments & Contact Persons ({contacts.length})
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!ctForm.contact_name.trim()) return;
                addContact({
                  customer_id: customer.id,
                  department: ctForm.department.trim(),
                  contact_name: ctForm.contact_name.trim(),
                  designation: ctForm.designation.trim(),
                  phone: ctForm.phone.trim(),
                  whatsapp: ctForm.whatsapp.trim() || ctForm.phone.trim(),
                  email: ctForm.email.trim(),
                  is_primary: contacts.length === 0,
                });
                setCtForm({
                  department: "",
                  contact_name: "",
                  designation: "",
                  phone: "",
                  whatsapp: "",
                  email: "",
                });
              }}
              className="mb-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6"
            >
              <input
                type="text"
                placeholder="Department"
                value={ctForm.department}
                onChange={(e) =>
                  setCtForm({ ...ctForm, department: e.target.value })
                }
                className={inputCls}
              />
              <input
                type="text"
                required
                placeholder="Contact Person *"
                value={ctForm.contact_name}
                onChange={(e) =>
                  setCtForm({ ...ctForm, contact_name: e.target.value })
                }
                className={inputCls}
              />
              <input
                type="text"
                placeholder="Designation"
                value={ctForm.designation}
                onChange={(e) =>
                  setCtForm({ ...ctForm, designation: e.target.value })
                }
                className={inputCls}
              />
              <input
                type="tel"
                placeholder="Phone"
                value={ctForm.phone}
                onChange={(e) => setCtForm({ ...ctForm, phone: e.target.value })}
                className={inputCls}
              />
              <input
                type="tel"
                placeholder="WhatsApp"
                value={ctForm.whatsapp}
                onChange={(e) =>
                  setCtForm({ ...ctForm, whatsapp: e.target.value })
                }
                className={inputCls}
              />
              <div className="flex gap-1.5">
                <input
                  type="email"
                  placeholder="Email"
                  value={ctForm.email}
                  onChange={(e) =>
                    setCtForm({ ...ctForm, email: e.target.value })
                  }
                  className={inputCls}
                />
                <Button type="submit" size="sm">
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </form>

            {contacts.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">
                No departments or contacts added yet.
              </p>
            ) : (
              <div className="grid-scroll overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="bg-slate-100 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Department</th>
                      <th className="px-3 py-2">Contact Person</th>
                      <th className="px-3 py-2">Designation</th>
                      <th className="px-3 py-2">Quick Reach</th>
                      <th className="px-3 py-2 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {contacts.map((ct) => {
                      const waNum = (ct.whatsapp || ct.phone).replace(/[^0-9]/g, "");
                      return (
                        <tr key={ct.id}>
                          <td className="px-3 py-2.5">
                            {ct.department ? (
                              <Badge color="slate">{ct.department}</Badge>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-900">
                            {ct.contact_name}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-600">
                            {ct.designation || "—"}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              {ct.phone && (
                                <a
                                  href={`tel:${ct.phone}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-slate-700 hover:bg-slate-100"
                                >
                                  <Phone className="h-3.5 w-3.5" /> {ct.phone}
                                </a>
                              )}
                              {waNum && (
                                <a
                                  href={`https://wa.me/${waNum}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-emerald-700 hover:bg-emerald-100"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                                </a>
                              )}
                              {ct.email && (
                                <a
                                  href={`mailto:${ct.email}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-sky-700 hover:bg-sky-100"
                                >
                                  <Mail className="h-3.5 w-3.5" /> Email
                                </a>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              onClick={() => deleteContact(ct.id)}
                              className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

export default function MappingPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading mapping...</div>}>
      <MappingContent />
    </Suspense>
  );
}
