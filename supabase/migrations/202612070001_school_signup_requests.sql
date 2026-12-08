create table if not exists public.school_signup_requests (
  id uuid primary key default gen_random_uuid(),
  school_name text not null,
  owner_name text not null,
  email text not null,
  phone text not null,
  city text not null,
  state text not null,
  student_count text,
  message text,
  requested_plan text not null default 'Growth',
  requested_expiry date not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text,
  reviewed_by text,
  reviewed_at timestamptz,
  provisioned_uid text,
  approved_plan text,
  approved_expiry date,
  created_at timestamptz not null default now()
);

create index if not exists school_signup_requests_status_created_idx
  on public.school_signup_requests (status, created_at desc);
create unique index if not exists school_signup_requests_pending_email_idx
  on public.school_signup_requests (lower(email)) where status = 'pending';
alter table public.school_signup_requests enable row level security;
revoke all on public.school_signup_requests from anon, authenticated;
