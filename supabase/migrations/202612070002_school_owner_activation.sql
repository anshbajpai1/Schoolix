create table if not exists public.school_owner_activations (
  token_hash text primary key,
  request_id uuid not null references public.school_signup_requests(id) on delete cascade,
  auth_uid uuid not null references auth.users(id) on delete cascade,
  email text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists school_owner_activations_request_idx
  on public.school_owner_activations (request_id, created_at desc);

alter table public.school_owner_activations enable row level security;
revoke all on public.school_owner_activations from anon, authenticated;
