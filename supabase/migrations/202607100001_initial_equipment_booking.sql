create extension if not exists btree_gist;

create table if not exists public.equipment (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  asset_tag text not null unique,
  location text not null,
  total_quantity integer not null default 1 check (total_quantity > 0),
  condition text not null default 'Good' check (condition in ('Excellent', 'Good', 'Maintenance')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment(id) on delete restrict,
  requester_name text not null,
  requester_email text not null,
  purpose text not null,
  event_name text not null,
  quantity integer not null default 1 check (quantity > 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'confirmed' check (status in ('confirmed', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint booking_time_is_valid check (ends_at > starts_at)
);

create index if not exists bookings_equipment_time_idx
  on public.bookings (equipment_id, starts_at, ends_at);

alter table public.bookings
  drop constraint if exists bookings_no_overlapping_confirmed_reservations;

alter table public.bookings
  add constraint bookings_no_overlapping_confirmed_reservations
  exclude using gist (
    equipment_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status = 'confirmed');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists equipment_set_updated_at on public.equipment;
create trigger equipment_set_updated_at
before update on public.equipment
for each row execute function public.set_updated_at();

drop trigger if exists bookings_set_updated_at on public.bookings;
create trigger bookings_set_updated_at
before update on public.bookings
for each row execute function public.set_updated_at();

alter table public.equipment enable row level security;
alter table public.bookings enable row level security;

drop policy if exists "Public demo can read equipment" on public.equipment;
create policy "Public demo can read equipment"
on public.equipment for select to anon, authenticated using (true);

drop policy if exists "Public demo can manage equipment" on public.equipment;
create policy "Public demo can manage equipment"
on public.equipment for all to anon, authenticated using (true) with check (true);

drop policy if exists "Public demo can read bookings" on public.bookings;
create policy "Public demo can read bookings"
on public.bookings for select to anon, authenticated using (true);

drop policy if exists "Public demo can manage bookings" on public.bookings;
create policy "Public demo can manage bookings"
on public.bookings for all to anon, authenticated using (true) with check (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.equipment to anon, authenticated;
grant select, insert, update, delete on public.bookings to anon, authenticated;

insert into public.equipment (name, category, asset_tag, location, total_quantity, condition, notes)
values
  ('Sony Alpha A7 IV', 'Camera', 'CAM-001', 'Media Lab A', 1, 'Excellent', 'Includes 28–70mm lens and two batteries.'),
  ('Epson EB-L630U Projector', 'Projector', 'PROJ-004', 'AV Store', 1, 'Good', 'Laser projector with HDMI and USB-C adapters.'),
  ('Rode Wireless GO II', 'Audio', 'AUD-012', 'Media Lab B', 1, 'Excellent', 'Dual wireless microphone kit.'),
  ('Manfrotto Tripod Kit', 'Support', 'SUP-008', 'Media Lab A', 1, 'Good', 'Fluid head tripod with carry case.'),
  ('MacBook Pro 14-inch', 'Computer', 'COMP-006', 'Digital Studio', 1, 'Good', 'M-series laptop with presentation adapters.')
on conflict (asset_tag) do nothing;

insert into public.bookings (
  equipment_id,
  requester_name,
  requester_email,
  purpose,
  event_name,
  quantity,
  starts_at,
  ends_at,
  status
)
select
  e.id,
  'Aisha Rahman',
  'aisha.rahman@example.edu',
  'Record student interviews for the sustainability showcase.',
  'Green Campus Showcase',
  1,
  date_trunc('day', now()) + interval '1 day 09:00',
  date_trunc('day', now()) + interval '1 day 12:00',
  'confirmed'
from public.equipment e
where e.asset_tag = 'CAM-001'
  and not exists (
    select 1 from public.bookings b where b.event_name = 'Green Campus Showcase'
  );
