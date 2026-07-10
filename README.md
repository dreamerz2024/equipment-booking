# Equiply

A public, demo-ready university equipment booking application built with Next.js and Supabase.

## What works

- Browse current equipment availability without signing in.
- Create a real reservation that persists to Supabase.
- Prevent overlapping confirmed bookings at the database layer.
- Complete or cancel bookings and immediately release availability.
- Add, edit, and remove equipment from the asset register.
- Review upcoming reservations and recorded utilisation hours.
- Use the full workflow on desktop or mobile.

## Stack

- Next.js 15 App Router and React 19
- Supabase Postgres, REST API, and row-level security
- TypeScript and Tailwind CSS 4
- Vercel deployment from the `main` branch

## Local development

Create `.env.local` with:

```text
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

Then run:

```bash
npm install
npm run dev
```

Apply [`supabase/migrations/202607100001_initial_equipment_booking.sql`](supabase/migrations/202607100001_initial_equipment_booking.sql) to a Supabase project before opening the app.

## Verification

```bash
npm run typecheck
npm run build
```

The verified success path creates a booking through the public role, reads it back, rejects an overlapping reservation with PostgreSQL error `23P01`, and releases the slot when the booking is cancelled.

See [`docs/CASE_STUDY.md`](docs/CASE_STUDY.md) for the product case study.
