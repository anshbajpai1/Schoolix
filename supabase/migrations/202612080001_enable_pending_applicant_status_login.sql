-- Pending school owners need to authenticate so the app can show their own
-- application status. The frontend and server-side status endpoint keep them
-- out of school dashboards until the request is approved.
update auth.users as users
set banned_until = null,
    updated_at = now()
from public.school_signup_requests as requests
where requests.auth_uid = users.id
  and requests.status = 'pending'
  and users.raw_app_meta_data->>'role' = 'pending_school_owner'
  and users.raw_app_meta_data->>'signupRequestId' = requests.id::text
  and users.banned_until is not null;
