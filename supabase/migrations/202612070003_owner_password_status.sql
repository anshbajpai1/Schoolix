alter table public.school_signup_requests
  add column if not exists password_set_at timestamptz;
