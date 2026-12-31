# Energia CRM System

Mobile-first cloud web app & **iPhone PWA** replacing **Sales Dashboard 2027 - Hashim (DMM)** — starting fresh with **2027** (empty customer list, bulk Excel/CSV import ready) and architected for multi-user team rollout later.

- **Currency:** SAR
- **Language:** English
- **Stack:** Next.js 15 (App Router, TypeScript) + Tailwind CSS + Recharts + Supabase (PostgreSQL/Auth/Storage) + Vercel + PWA

---

## Quick Start (Local)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Without Supabase env vars, the app runs in **Local Preview Mode** (saving all data safely in your browser).

---

## Go Live in the Cloud (Free: \$0/month)

### 1. Set up Supabase (Free Database + Login)
1. Create a free project at **https://supabase.com**.
2. Open **SQL Editor → New Query**.
3. Copy and run the full contents of [`supabase/schema.sql`](./supabase/schema.sql).
4. Copy **Project URL** and **anon public key** from **Settings → API**.

> *Note: Supabase free tier projects pause after 7 days of zero activity — opening it once a week keeps it active, or click Resume anytime.*

### 2. Deploy to Vercel (Free HTTPS Hosting)
1. Push this folder to a **GitHub** repository (or import directly into **https://vercel.com**).
2. In Vercel Project Settings → **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Deploy. Vercel provides automatic **HTTPS**, required for iPhone **GPS pin** and **PWA Home Screen** install.

### 3. Install on iPhone (Apple)
1. Open your deployed HTTPS URL in **Safari**.
2. Tap the **Share** button → **Add to Home Screen**.
3. Open **Energia CRM** from your Home Screen — full-screen app layout, bottom navigation, one-tap GPS location pin, WhatsApp/Call/Email contact buttons, **Google Calendar (Option A)**, and **Apple Calendar (`.ics`)** reminders.

---

## Key Modules
- **Dashboard & Analysis** — All Excel KPIs, charts, Key Points, Quarterly breakdown, Top 20 customers, Quote pipeline, Lost orders, and Budget vs. Achievement *(with optional manual monthly override)*
- **Forecast Sheet** — Excel-style Customer × Jan–Dec grid with **Monthly Target Plan**, **Forecast**, and auto **Achieved** *(from Invoices by Invoice Date)* + *"Fill evenly"* shortcut
- **Material Demand Forecast & Material Summary** — Per-customer material demand with single month or From–To range (**total split evenly across range**) + procurement roll-up summary & Excel export
- **Customers & New Customer Creation Sheet** — Starts empty; manual lean sheet (`Address/Location`, `Payment Terms: Cash / 30 / 60 / 90 days`, `Important` flag) + **Excel/CSV Bulk Import** with column mapping
- **Customer-Wise Mapping** — Consumables (with brand), Machines (with brand), and Departments + Contacts (name, designation, phone, WhatsApp, email)
- **Customer Visit Plans & Daily Visit Reports** — Visit type (`Sales` / `Collection` / `Technical` / `Delivery`), **GPS pin**, competitor notes, next visit date, action needed + date, **Google & Apple Calendar reminders**, manager sign-off, and **Print/PDF export**
- **Quotes → Pending Orders → Invoices & Payment Follow-up** — Simple total value quotes, multi-invoice partial deliveries, **multiple partial payments per invoice**, and **in-app bell alerts** for overdue and 7-day due-soon payments
- **Settings** — Individual monthly targets (**Jan–Dec**), year carry-forward (`2027`, `2028+`), quote categories, due-soon alert days, JSON backup/restore
