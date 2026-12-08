alter table public.school_signup_requests
  add column if not exists auth_uid uuid references auth.users(id) on delete set null,
  add column if not exists password_selected_at timestamptz;

create unique index if not exists school_signup_requests_auth_uid_idx
  on public.school_signup_requests (auth_uid) where auth_uid is not null;
