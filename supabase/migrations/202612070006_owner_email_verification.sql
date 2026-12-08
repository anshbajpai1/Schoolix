alter table public.school_signup_requests
  add column if not exists email_verification_hash text,
  add column if not exists email_verification_expires_at timestamptz,
  add column if not exists email_verified_at timestamptz;

create unique index if not exists school_signup_requests_verification_hash_idx
  on public.school_signup_requests (email_verification_hash)
  where email_verification_hash is not null;
