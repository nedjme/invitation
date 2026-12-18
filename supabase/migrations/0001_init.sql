-- ─────────────────────────────────────────────────────────────────────────────
--  Wedding invitation platform — initial schema
--
--  Security model
--  • Row Level Security is ENABLED on every table and NO policy is granted to
--    the `anon` or `authenticated` roles. The browser can therefore never read
--    or write any row directly with the public (anon) key.
--  • All reads/writes happen on the server (Next.js server components, server
--    actions and route handlers) with the service-role key, which bypasses RLS.
--  • Guests are identified only by an unguessable invitation token.
--  • Administrators sign in with Supabase Auth; the server then checks that
--    their e-mail is listed in `admin_users` before doing anything.
-- ─────────────────────────────────────────────────────────────────────────────

create extension if not exists pgcrypto;

-- ── Enums ────────────────────────────────────────────────────────────────────
do $$ begin
  create type public.rsvp_status as enum ('pending', 'accepted', 'declined');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.accommodation_need as enum ('needed', 'arranged', 'unsure');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.invite_status as enum ('not_generated', 'active', 'revoked');
exception when duplicate_object then null; end $$;

-- ── updated_at helper ────────────────────────────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ── Administrators ───────────────────────────────────────────────────────────
create table if not exists public.admin_users (
  email      text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);

-- ── Wedding settings (single row) ────────────────────────────────────────────
create table if not exists public.wedding_settings (
  id                    smallint primary key default 1 check (id = 1),

  partner_one           text not null default 'Nedjm Eddine Farah',
  partner_two           text not null default 'Ayoub Sadry',

  wedding_date          date not null default '2027-05-22',
  ceremony_time         time not null default '13:30',
  timezone              text not null default 'Europe/Paris',

  venue_name            text not null default 'Mairie de Trappes',
  venue_address         text not null default '1 place de la République, 78190 Trappes, France',
  venue_maps_url        text not null default 'https://www.google.com/maps/search/?api=1&query=Mairie%20de%20Trappes%2C%201%20place%20de%20la%20R%C3%A9publique%2C%2078190%20Trappes',

  restaurant_published  boolean not null default false,
  restaurant_name       text,
  restaurant_address    text,
  restaurant_maps_url   text,
  restaurant_time       text,

  invitation_message    text,
  invitation_message_fr text,
  closing_message       text,
  closing_message_fr    text,
  dress_code            text,
  dress_code_fr         text,

  rsvp_open             boolean not null default true,
  rsvp_deadline         date default '2027-04-01',
  custom_questions      jsonb not null default '[]'::jsonb,

  theme_accent          text not null default 'olive',
  theme_paper           text not null default 'ivory',
  show_countdown        boolean not null default true,
  music_url             text,
  music_enabled         boolean not null default true,
  sound_default         text not null default 'on',
  guestbook_enabled     boolean not null default true,
  guestbook_public      boolean not null default false,

  updated_at            timestamptz not null default now()
);

drop trigger if exists wedding_settings_touch on public.wedding_settings;
create trigger wedding_settings_touch before update on public.wedding_settings
  for each row execute function public.touch_updated_at();

insert into public.wedding_settings (id) values (1) on conflict (id) do nothing;

-- ── Guests / invitations / RSVP ──────────────────────────────────────────────
create table if not exists public.guests (
  id                  uuid primary key default gen_random_uuid(),

  first_name          text not null check (char_length(first_name) between 1 and 80),
  last_name           text not null default '' check (char_length(last_name) <= 80),
  greeting_name       text check (char_length(greeting_name) <= 120),
  email               text check (char_length(email) <= 200),
  phone               text check (char_length(phone) <= 40),
  max_attendees       integer not null default 1 check (max_attendees between 1 and 20),
  language            text not null default 'en' check (language in ('en', 'fr')),
  notes               text check (char_length(notes) <= 2000),

  invite_token        text unique check (invite_token is null or char_length(invite_token) >= 20),
  invite_status       public.invite_status not null default 'not_generated',
  invite_generated_at timestamptz,

  open_count          integer not null default 0,
  first_opened_at     timestamptz,
  last_opened_at      timestamptz,

  rsvp_status         public.rsvp_status not null default 'pending',
  attendees           integer check (attendees is null or attendees between 0 and 20),
  accommodation       public.accommodation_need,
  dietary             text check (char_length(dietary) <= 500),
  message             text check (char_length(message) <= 2000),
  rsvp_answers        jsonb not null default '{}'::jsonb,
  responded_at        timestamptz,
  rsvp_updated_at     timestamptz,
  rsvp_revision       integer not null default 0,

  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists guests_rsvp_status_idx on public.guests (rsvp_status);
create index if not exists guests_accommodation_idx on public.guests (accommodation);

drop trigger if exists guests_touch on public.guests;
create trigger guests_touch before update on public.guests
  for each row execute function public.touch_updated_at();

-- ── Activity log ─────────────────────────────────────────────────────────────
create table if not exists public.invitation_events (
  id         bigint generated always as identity primary key,
  guest_id   uuid references public.guests (id) on delete cascade,
  kind       text not null check (kind in (
               'opened', 'rsvp_accepted', 'rsvp_declined', 'rsvp_updated',
               'link_generated', 'link_revoked', 'guestbook')),
  created_at timestamptz not null default now()
);

create index if not exists invitation_events_created_idx on public.invitation_events (created_at desc);
create index if not exists invitation_events_guest_idx on public.invitation_events (guest_id);

-- ── Guestbook ────────────────────────────────────────────────────────────────
create table if not exists public.guestbook_entries (
  id          uuid primary key default gen_random_uuid(),
  guest_id    uuid references public.guests (id) on delete set null,
  author_name text not null check (char_length(author_name) between 1 and 120),
  message     text not null check (char_length(message) between 1 and 1500),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  created_at  timestamptz not null default now()
);

create index if not exists guestbook_entries_created_idx on public.guestbook_entries (created_at desc);

-- ── Atomic "invitation opened" counter ───────────────────────────────────────
create or replace function public.record_invitation_open(p_guest_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.guests
     set open_count      = open_count + 1,
         first_opened_at = coalesce(first_opened_at, now()),
         last_opened_at  = now()
   where id = p_guest_id;
  insert into public.invitation_events (guest_id, kind) values (p_guest_id, 'opened');
$$;

revoke all on function public.record_invitation_open(uuid) from public, anon, authenticated;
grant execute on function public.record_invitation_open(uuid) to service_role;

-- ── Row Level Security: deny everything to anon/authenticated ────────────────
alter table public.admin_users        enable row level security;
alter table public.wedding_settings   enable row level security;
alter table public.guests             enable row level security;
alter table public.invitation_events  enable row level security;
alter table public.guestbook_entries  enable row level security;

revoke all on public.admin_users, public.wedding_settings, public.guests,
              public.invitation_events, public.guestbook_entries
  from anon, authenticated;

-- ── Add yourselves as administrators (edit the e-mails, then run) ────────────
-- insert into public.admin_users (email) values
--   ('first.admin@example.com'),
--   ('second.admin@example.com')
-- on conflict do nothing;
