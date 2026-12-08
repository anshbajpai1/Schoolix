# Schoolix showcase deployment

This folder is a standalone public website. Host its four web files (`index.html`, `style.css`, `site.js`, `config.js`) at a separate URL. It has no build step or ERP credentials.

1. In `config.js`, set `ERP_URL` to your ERP login URL when hosting the showcase on a separate domain. Locally, `../index.html` opens the existing Schoolix login page. Set `REQUEST_API_URL` to the deployed `school-signup-requests` Edge Function.
2. Apply all school signup migrations and deploy `school-signup-requests` and `owner-password-setup` with `--no-verify-jwt`. Deploy `create-school-admin` normally. Public submissions and legacy token redemption require the first two flags; review and provisioning verify the super admin's access token inside their functions.
3. Build and deploy the ERP separately. Its login page does not show a showcase link; the showcase's ERP login links are configured in `config.js`.

The owner chooses a password on the public request form. It goes over HTTPS to Supabase Auth and is never stored in the request table. The pending Auth account is banned, so it cannot sign in before approval. The owner verifies their email from the link sent by Schoolix. Super admin sees the request immediately, can resend verification, and can approve only after verification. Approval activates the same account; the owner signs in with the email and password chosen on the form. Rejection releases the pending login. Legacy requests submitted before this change still use a single-use password setup link and can be resent from the reviewed list.
