alter table public.school_signup_requests
  add column if not exists activated_at timestamptz;
