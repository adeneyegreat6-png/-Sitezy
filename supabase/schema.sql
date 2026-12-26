-- Paste this whole file into Supabase: SQL Editor, then Run.
create table public.enquiries (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  business_name    text not null,
  business_type    text not null,
  current_link     text,
  goals            text[] not null default '{}',
  pages            text[] not null default '{}',
  other_pages      text,
  styles           text[] not null default '{}',
  liked_sites      text,
  budget           text not null,
  timing           text not null,
  name             text not null,
  email            text not null,
  phone            text not null,
  contact_method   text not null,
  consent          boolean not null check (consent),
  consent_at       timestamptz not null,
  call_booked_at   timestamptz,
  call_time        timestamptz,
  reminder_sent_at timestamptz
);

-- Row level security ON with no policies: the public can neither read nor write.
alter table public.enquiries enable row level security;
revoke all on public.enquiries from anon, authenticated;
-- Only the server, using the secret key, can get in.
grant select, insert, update, delete on public.enquiries to service_role;
