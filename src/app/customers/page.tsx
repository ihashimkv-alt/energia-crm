"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Download,
  ExternalLink,
  Network,
  Pencil,
  Printer,
  Search,
  Star,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from "lucide-react";
import { useCRM } from "@/context/CRMContext";
import type { Customer, PaymentTerms } from "@/lib/types";
import {
  PAYMENT_TERMS_OPTIONS,
  formatSAR,
  todayISO,
} from "@/lib/utils";
import { exportRowsToExcel, parseSpreadsheetFile } from "@/lib/excel";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  inputCls,
} from "@/components/ui";

export default function CustomersPage() {
  const {
    state,
    activeYear,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    bulkImportCustomers,
  } = useCRM();

  const [query, setQuery] = useState("");
  const [filterImportant, setFilterImportant] = useState(false);
  const [filterTerms, setFilterTerms] = useState<string>("All");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [toast, setToast] = useState("");

  // Creation Sheet form state (lean: Payment terms + Address/Location per requirement)
  const [form, setForm] = useState({
    name: "",
    address_location: "",
    payment_terms: "30 days" as PaymentTerms,
    is_important: false,
    date_started: todayISO(),
    potential_value: "",
    notes: "",
    drive_url: "",
    contact_name: "",
    phone: "",
    email: "",
  });

  // Bulk import state
  const importFileRef = useRef<HTMLInputElement>(null);
  const [importHeaders, setImportHeaders] = useState<string[]>([]);
  const [importRows, setImportRows] = useState<Record<string, string>[]>([]);
  const [colMap, setColMap] = useState({
    name: "",
    address_location: "",
    payment_terms: "",
    is_important: "",
    contact_name: "",
    phone: "",
    email: "",
  });

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const openNewSheet = () => {
    setEditing(null);
    setForm({
      name: "",
      address_location: "",
      payment_terms: "30 days",
      is_important: false,
      date_started: todayISO(),
      potential_value: "",
      notes: "",
      drive_url: "",
      contact_name: "",
      phone: "",
      email: "",
    });
    setCreateOpen(true);
  };

  const openEditSheet = (c: Customer) => {
    setEditing(c);
    setForm({
      name: c.name,
      address_location: c.address_location,
      payment_terms: c.payment_terms,
      is_important: c.is_important,
      date_started: c.date_started || "",
      potential_value: c.potential_value ? String(c.potential_value) : "",
      notes: c.notes,
      drive_url: c.drive_url,
      contact_name: "",
      phone: "",
      email: "",
    });
    setCreateOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (editing) {
      updateCustomer(editing.id, {
        name: form.name.trim(),
        address_location: form.address_location.trim(),
        payment_terms: form.payment_terms,
        is_important: form.is_important,
        date_started: form.date_started || null,
        potential_value: Number(form.potential_value) || 0,
        notes: form.notes.trim(),
        drive_url: form.drive_url.trim(),
      });
      flash("Customer updated.");
    } else {
      addCustomer({
        name: form.name.trim(),
        address_location: form.address_location.trim(),
        payment_terms: form.payment_terms,
        is_important: form.is_important,
        date_started: form.date_started || null,
        potential_value: Number(form.potential_value) || 0,
        notes: form.notes.trim(),
        drive_url: form.drive_url.trim(),
        owner_name: state.current_user.name,
        primary_contact: form.contact_name.trim()
          ? {
              contact_name: form.contact_name.trim(),
              phone: form.phone.trim(),
              whatsapp: form.phone.trim(),
              email: form.email.trim(),
            }
          : undefined,
      });
      flash("New customer created.");
    }
    setCreateOpen(false);
  };

  const handleImportFile = async (file: File) => {
    const { headers, rows } = await parseSpreadsheetFile(file);
    setImportHeaders(headers);
    setImportRows(rows);
    const guess = (keywords: string[]) =>
      headers.find((h) =>
        keywords.some((k) => h.toLowerCase().includes(k))
      ) || "";
    setColMap({
      name: guess(["customer", "company", "name"]) || headers[0] || "",
      address_location: guess(["address", "location", "city"]),
      payment_terms: guess(["term", "payment"]),
      is_important: guess(["important", "vip", "key", "tier"]),
      contact_name: guess(["contact", "person"]),
      phone: guess(["phone", "mobile", "tel", "whatsapp"]),
      email: guess(["email", "mail"]),
    });
    setImportOpen(true);
  };

  const handleConfirmImport = () => {
    if (!colMap.name) return;
    const mapped = importRows.map((r) => {
      const rawTerms = (colMap.payment_terms ? r[colMap.payment_terms] : "").toLowerCase();
      let payment_terms: PaymentTerms = "30 days";
      if (rawTerms.includes("cash")) payment_terms = "Cash";
      else if (rawTerms.includes("60")) payment_terms = "60 days";
      else if (rawTerms.includes("90")) payment_terms = "90 days";
      else if (rawTerms.includes("30")) payment_terms = "30 days";

      const rawImp = (colMap.is_important ? r[colMap.is_important] : "").toLowerCase();
      const is_important = ["yes", "y", "true", "1", "important", "key"].includes(rawImp);

      return {
        name: r[colMap.name] || "",
        address_location: colMap.address_location ? r[colMap.address_location] : "",
        payment_terms,
        is_important,
        contact_name: colMap.contact_name ? r[colMap.contact_name] : "",
        phone: colMap.phone ? r[colMap.phone] : "",
        email: colMap.email ? r[colMap.email] : "",
      };
    });
    const res = bulkImportCustomers(mapped);
    setImportOpen(false);
    setImportRows([]);
    flash(`Imported ${res.added} customer(s)${res.skipped ? ` (${res.skipped} duplicate/empty skipped)` : ""}.`);
  };

  const filtered = useMemo(() => {
    return state.customers
      .filter((c) => {
        if (filterImportant && !c.is_important) return false;
        if (filterTerms !== "All" && c.payment_terms !== filterTerms) return false;
        if (query.trim()) {
          const q = query.toLowerCase();
          return (
            c.name.toLowerCase().includes(q) ||
            c.address_location.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (a.is_important !== b.is_important) return a.is_important ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [state.customers, query, filterImportant, filterTerms]);

  const handleExport = () => {
    exportRowsToExcel(
      filtered.map((c) => ({
        "Customer Name": c.name,
        "Address / Location": c.address_location,
        "Payment Terms": c.payment_terms,
        Important: c.is_important ? "Yes" : "No",
        "Date Started": c.date_started || "",
        "Potential (SAR)": c.potential_value,
        Notes: c.notes,
      })),
      `Energia-Customers-${activeYear}.xlsx`,
      "Customers"
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers & Creation Sheet"
        subtitle={`${state.customers.length} total accounts • ${state.customers.filter((c) => c.is_important).length} marked important`}
        actions={
          <>
            <input
              ref={importFileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImportFile(f);
                e.target.value = "";
              }}
            />
            <Button
              variant="secondary"
              onClick={() => importFileRef.current?.click()}
            >
              <Upload className="h-4 w-4" /> Import Excel/CSV
            </Button>
            {state.customers.length > 0 && (
              <Button variant="secondary" onClick={handleExport}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            <Button onClick={openNewSheet}>
              <UserPlus className="h-4 w-4" /> New Customer Sheet
            </Button>
          </>
        }
      />

      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {toast}
        </div>
      )}

      {/* Search & Filters */}
      <Card className="p-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search customer name or address/location..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className={`${inputCls} pl-9`}
            />
          </div>
          <select
            value={filterTerms}
            onChange={(e) => setFilterTerms(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="All">All Terms</option>
            {PAYMENT_TERMS_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setFilterImportant(!filterImportant)}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
              filterImportant
                ? "border-amber-300 bg-amber-50 text-amber-800"
                : "border-slate-300 bg-white text-slate-600"
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${filterImportant ? "fill-amber-500 text-amber-500" : ""}`} />
            Important Only
          </button>
        </div>
      </Card>

      {/* Customer Table / Empty State */}
      {state.customers.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No customers yet"
          description="Your Energia CRM starts fresh for 2027. Create a customer with the New Customer Creation Sheet or upload your Excel/CSV customer list."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={openNewSheet}>
                <UserPlus className="h-4 w-4" /> Create First Customer
              </Button>
              <Button
                variant="secondary"
                onClick={() => importFileRef.current?.click()}
              >
                <Upload className="h-4 w-4" /> Import Excel / CSV
              </Button>
            </div>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="grid-scroll overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-[#17365d] text-xs uppercase tracking-wide text-white">
                <tr>
                  <th className="px-4 py-3">Customer Name</th>
                  <th className="px-4 py-3">Address / Location</th>
                  <th className="px-4 py-3">Payment Terms</th>
                  <th className="px-4 py-3">Date Started</th>
                  <th className="px-4 py-3 text-right">Potential</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => {
                  const contacts = state.customer_contacts.filter(
                    (ct) => ct.customer_id === c.id
                  ).length;
                  return (
                    <tr
                      key={c.id}
                      className={
                        c.is_important
                          ? "bg-sky-50/50 hover:bg-sky-50"
                          : "hover:bg-slate-50"
                      }
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              updateCustomer(c.id, {
                                is_important: !c.is_important,
                              })
                            }
                            className="cursor-pointer"
                            title="Toggle Important Customer"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                c.is_important
                                  ? "fill-amber-400 text-amber-500"
                                  : "text-slate-300 hover:text-amber-400"
                              }`}
                            />
                          </button>
                          <div>
                            <div className="font-semibold text-slate-900">
                              {c.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {contacts} contact(s)
                              {c.drive_url && (
                                <>
                                  {" "}
                                  •{" "}
                                  <a
                                    href={c.drive_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 text-sky-600 hover:underline"
                                  >
                                    Drive <ExternalLink className="h-3 w-3" />
                                  </a>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {c.address_location || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          color={
                            c.payment_terms === "Cash"
                              ? "green"
                              : c.payment_terms === "90 days"
                              ? "amber"
                              : "blue"
                          }
                        >
                          {c.payment_terms}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {c.date_started || "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-semibold text-slate-800">
                        {c.potential_value > 0 ? formatSAR(c.potential_value) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/mapping?customer=${c.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100"
                          >
                            <Network className="h-3.5 w-3.5" /> Mapping
                          </Link>
                          <button
                            onClick={() => openEditSheet(c)}
                            className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            title="Edit"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Delete "${c.name}" and all linked records?`
                                )
                              ) {
                                deleteCustomer(c.id);
                              }
                            }}
                            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* New Customer Creation Sheet Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={
          editing ? "Edit Customer Details" : "New Customer Creation Sheet"
        }
      >
        <form onSubmit={handleSave} className="print-area space-y-4">
          <Field label="Customer / Company Name" required>
            <input
              type="text"
              required
              placeholder="e.g. ABC Industrial Services Co."
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputCls}
            />
          </Field>

          <Field label="Address / Location" required>
            <textarea
              rows={2}
              placeholder="Industrial Area, Street, City"
              value={form.address_location}
              onChange={(e) =>
                setForm({ ...form, address_location: e.target.value })
              }
              className={inputCls}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Payment Terms" required>
              <select
                value={form.payment_terms}
                onChange={(e) =>
                  setForm({
                    ...form,
                    payment_terms: e.target.value as PaymentTerms,
                  })
                }
                className={inputCls}
              >
                {PAYMENT_TERMS_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Date Started" hint="Used for New Customers / Quarter">
              <input
                type="date"
                value={form.date_started}
                onChange={(e) =>
                  setForm({ ...form, date_started: e.target.value })
                }
                className={inputCls}
              />
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Annual Potential (SAR)">
              <input
                type="number"
                placeholder="0"
                value={form.potential_value}
                onChange={(e) =>
                  setForm({ ...form, potential_value: e.target.value })
                }
                className={inputCls}
              />
            </Field>
            <Field label="Important Customer">
              <label className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.is_important}
                  onChange={(e) =>
                    setForm({ ...form, is_important: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#17365d]"
                />
                <Star className="h-4 w-4 text-amber-500" />
                Mark as Important Account
              </label>
            </Field>
          </div>

          {!editing && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 text-xs font-bold text-slate-700">
                Optional Primary Contact (add more in Customer Mapping)
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Contact Name"
                  value={form.contact_name}
                  onChange={(e) =>
                    setForm({ ...form, contact_name: e.target.value })
                  }
                  className={inputCls}
                />
                <input
                  type="tel"
                  placeholder="Phone / WhatsApp"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className={inputCls}
                />
                <input
                  type="email"
                  placeholder="Email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          <Field label="Google Drive Folder Link (Optional)">
            <input
              type="url"
              placeholder="https://drive.google.com/..."
              value={form.drive_url}
              onChange={(e) => setForm({ ...form, drive_url: e.target.value })}
              className={inputCls}
            />
          </Field>

          <Field label="Notes">
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={inputCls}
            />
          </Field>

          <div className="no-print flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" /> Print / PDF
            </Button>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">
                {editing ? "Save Changes" : "Create Customer"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Bulk Excel/CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={`Bulk Customer Import (${importRows.length} rows detected)`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Map columns from your Excel/CSV file below. Duplicates (matching
            existing customer names) are automatically skipped.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["name", "Customer Name *", true],
                ["address_location", "Address / Location", false],
                ["payment_terms", "Payment Terms", false],
                ["is_important", "Important (Yes/No)", false],
                ["contact_name", "Primary Contact Name", false],
                ["phone", "Phone / WhatsApp", false],
                ["email", "Email", false],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label}>
                <select
                  value={colMap[key]}
                  onChange={(e) =>
                    setColMap({ ...colMap, [key]: e.target.value })
                  }
                  className={inputCls}
                >
                  <option value="">— Skip —</option>
                  {importHeaders.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </Field>
            ))}
          </div>

          {importRows.length > 0 && colMap.name && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="mb-1.5 text-[11px] font-bold uppercase text-slate-500">
                Preview (first 5 rows)
              </div>
              <ul className="space-y-1 text-xs text-slate-700">
                {importRows.slice(0, 5).map((r, i) => (
                  <li key={i} className="truncate">
                    • <strong>{r[colMap.name]}</strong>
                    {colMap.address_location && r[colMap.address_location]
                      ? ` — ${r[colMap.address_location]}`
                      : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button variant="secondary" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleConfirmImport} disabled={!colMap.name}>
              <Upload className="h-4 w-4" /> Import {importRows.length} Rows
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
