# Equiply — equipment booking without the spreadsheet chase

## The problem

University admin teams need a quick answer to two everyday questions: “Can I book this equipment?” and “Are our resources actually being used?” Spreadsheets make availability hard to trust and allow overlapping reservations.

## The product decision

Equiply makes the homepage the working product rather than a marketing page or login wall. A recruiter—or an administrator—can understand the inventory, reserve an asset, and see the schedule update in under 30 seconds.

The core objects are deliberately small: equipment and bookings. Confirmed booking ranges cannot overlap for the same asset. That rule lives in PostgreSQL, so it remains true regardless of which screen or client creates the reservation.

## The workflow

1. Open the public dashboard and scan live availability.
2. Choose an asset, start and end time, requester, event, and purpose.
3. Confirm the reservation; Supabase persists it and the schedule updates.
4. If the slot clashes, the user gets a clear corrective message.
5. Complete or cancel the booking to keep utilisation and availability accurate.

## Admin capability

The same demo includes a practical asset register. Staff can add new equipment, edit its location and condition, and remove assets that have no booking history. Upcoming bookings and cumulative booked hours give a concise operational view.

## Technical highlights

- PostgreSQL exclusion constraint prevents overlapping confirmed reservations.
- Row-level security enables the intentional public demo while preserving an explicit later path to authentication.
- Supabase is the single source of truth; there is no local-only or mock persistence.
- Responsive UI supports a 30-second portfolio demonstration on desktop and mobile.
- Production builds are verified with strict TypeScript checks.

## Validation result

The end-to-end database test created and persisted a booking, rejected an overlapping booking, and removed the test reservation successfully. The production Next.js build also completed successfully.

## Next step before real institutional data

Add university SSO, role-based access, audit history, and private row-level policies. The public write policies in v1 are intentional for a frictionless portfolio demo and must be replaced before storing real user data.
