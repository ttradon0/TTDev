# TTDev · Common Room at Chulalongkorn University

A university meeting-room booking demo for Students and Administrators at Chulalongkorn University. The interface uses Next.js App Router, Supabase Auth/Postgres, shadcn/ui, React Hook Form, Zod, and a small React Bits motion component. The visual direction pairs white and soft pink surfaces with a deep rose accent and restrained motion.

## Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The seed script also needs a server-only `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) and private `DEMO_ADMIN_PASSWORD` and `DEMO_STUDENT_PASSWORD` values.
4. For a local database, install Docker and the Supabase CLI, run `supabase start`, and copy its API URL and keys into `.env.local`. Then run `supabase db reset` to create the local database and apply every migration.
5. Run `npm run seed:demo` to create or update the demo accounts, rooms, and historical bookings. This also resets the demo account passwords to the values in `.env.local`.
6. Start the app with `npm run dev`.

The administrator email is `admin@ttdev.demo`; its password is the value of `DEMO_ADMIN_PASSWORD` in `.env.local`. Passwords are intentionally not stored in the repository. To choose a new admin password, change that value and rerun `npm run seed:demo`. Do not share or commit `.env.local`.

The Supabase schema and booking RPCs are in `supabase/migrations`. To apply pending migrations to a hosted project, run `supabase link --project-ref <project-ref>` and then `supabase db push`; review the target project before applying schema changes. The SQL schema uses explicit table grants and row-level security. Public visitors can browse rooms and book with a name, while administrator account access remains restricted. The seed script provisions the admin account; visitors do not need an account to book.

The local Supabase template disables email and general sign-ups. Keep sign-ups disabled in hosted projects too; public bookings do not use Supabase anonymous sign-ins or require an Auth account.

## Booking behavior

- Bangkok time, day view only, with 30-minute slots from 06:00 through 18:00.
- A booking may last 30, 60, 90, or 120 minutes and must fit before closing.
- Booking starts must be in the next rolling 24 hours. Room capacity, maintenance status, guest active-booking limits, cancellation cutoffs, and overlap prevention are checked in Postgres as well as the UI.
- PostgreSQL serializes competing guest bookings per browser session and has an exclusion constraint for overlapping room intervals.
- Guests can cancel from the browser that made the booking at least 30 minutes before the start. Admins can cancel at any time.
- Removing a room hides it from public booking and preserves its booking history.

## Verification

- `npm run lint` — ESLint.
- `npm run typecheck` — TypeScript.
- `npm run test:booking` — authenticated Supabase RPC concurrency check. Requires the seeded Student account, a server secret, and private environment values; it creates a temporary second Student and races both accounts for one slot, then removes the test data.
- `npm run test:browser` — Playwright guest booking/cancellation and Admin room-management flows. Requires Supabase configuration, a seeded admin account, and Playwright Chromium.

Resend is not configured because email notifications are out of scope. The repository is prepared for Vercel, and this setup does not deploy it.
