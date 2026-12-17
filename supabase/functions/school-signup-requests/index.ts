const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const SUPER_ADMIN_EMAIL = "anshbajpai4@gmail.com";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
const clean = (value: unknown, max = 200) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const serviceHeaders = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" };

class BrevoDeliveryError extends Error {}

async function checkBrevoResponse(response: Response, apiKey: string) {
  if (response.ok) return;
  const body = await response.json().catch(() => ({}));
  const providerMessage = String(body.message || "Request rejected");
  if (/unrecogni[sz]ed IP|unauthori[sz]ed IP|IP address.*(blocked|not authori[sz]ed)/i.test(providerMessage)) {
    console.error("Brevo transactional API blocked the server's outbound IP", response.status);
    throw new BrevoDeliveryError("Brevo blocked the server's outbound IP. Check Brevo Security > Authorized IPs. Supabase Edge IPs can change, so reliable sending needs a fixed-IP mail relay.");
  }
  const safeMessage = providerMessage
    .replaceAll(apiKey, "[redacted]").replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/[\r\n]+/g, " ").slice(0, 200);
  console.error("Brevo transactional API rejected request", response.status, safeMessage);
  throw new BrevoDeliveryError(`Brevo (${response.status}): ${safeMessage}`);
}

function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function verificationPage(message: string, ok: boolean) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Schoolix email verification</title><style>body{font-family:system-ui,sans-serif;background:#f2f5fa;color:#172b4d;min-height:100vh;display:grid;place-items:center;margin:0;padding:20px}main{max-width:460px;background:#fff;border:1px solid #dfe6f0;border-radius:10px;padding:34px;box-shadow:0 12px 36px #17345f12}b{display:inline-grid;place-items:center;background:#255ac8;color:#fff;width:34px;height:34px;border-radius:7px}h1{font-size:25px}p{line-height:1.6;color:#607089}.state{color:${ok ? "#087451" : "#b42318"};font-weight:700}</style></head><body><main><b>S</b><h1>Schoolix email verification</h1><p class="state">${escapeHtml(message)}</p><p>${ok ? "Your request is ready for review. Sign in with your chosen password anytime to track its status." : "Ask the Schoolix team to resend your verification link."}</p></main></body></html>`, {
    status: ok ? 200 : 410,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" },
  });
}

async function sendVerificationEmail(email: string, ownerName: string, schoolName: string, token: string) {
  const apiKey = Deno.env.get("BREVO_API_KEY");
  if (!apiKey) throw new Error("Email service is not configured");
  const link = `${SUPABASE_URL}/functions/v1/school-signup-requests?verify=${encodeURIComponent(token)}`;
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Schoolix", email: "schoolixteam@gmail.com" },
      to: [{ email }],
      subject: `Verify your email for ${schoolName} on Schoolix`,
      textContent: `Hello ${ownerName},\n\nVerify your email to continue your Schoolix school request:\n${link}\n\nThis link expires in 48 hours. Sign in with your chosen password to track your application. School access starts after approval.\n\nIf you did not request this, ignore this email.`,
      htmlContent: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;color:#172b4d"><h1 style="font-size:24px">Verify your email</h1><p>Hello ${escapeHtml(ownerName)},</p><p>Confirm your email for <strong>${escapeHtml(schoolName)}</strong> so the Schoolix team can review your request.</p><p><a href="${escapeHtml(link)}" style="display:inline-block;padding:13px 18px;background:#2255bb;color:#fff;text-decoration:none;border-radius:6px">Verify email</a></p><p>This link expires in 48 hours. Sign in to track your application. School access starts after approval.</p></div>`,
    }),
  });
  await checkBrevoResponse(response, apiKey);
}

async function sendDecisionEmail(request: Record<string, any>) {
  const apiKey = Deno.env.get("BREVO_API_KEY");
  if (!apiKey) throw new Error("Email service is not configured");
  const rejected = request.status === "rejected";
  const title = rejected ? "Your Schoolix request was declined" : "Your Schoolix school is approved";
  const reason = rejected ? clean(request.review_note, 1000) : "";
  const detail = rejected
    ? `Reason: ${reason || "Please contact Schoolix support for details."}\nYou can sign in to view your application status or contact schoolixteam@gmail.com for help.`
    : "Your school workspace is ready. Sign in with the password you chose when applying.";
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", headers: { "api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Schoolix", email: "schoolixteam@gmail.com" }, to: [{ email: request.email }],
      subject: title, textContent: `Hello ${request.owner_name},\n\n${request.school_name}\n${detail}\n\nhttps://schoolixerp.netlify.app/`,
      htmlContent: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;color:#172b4d"><h1 style="font-size:24px">${escapeHtml(title)}</h1><p>Hello ${escapeHtml(clean(request.owner_name))},</p><p><strong>${escapeHtml(clean(request.school_name))}</strong></p><p>${escapeHtml(detail).replace(/\n/g, "<br>")}</p><p><a href="https://schoolixerp.netlify.app/" style="display:inline-block;padding:12px 18px;background:#2255bb;color:white;text-decoration:none;border-radius:6px">Sign in to Schoolix</a></p></div>`,
    }),
  });
  await checkBrevoResponse(response, apiKey);
}

async function rest(path: string, init: RequestInit = {}) {
  if (!SUPABASE_URL || !SERVICE_KEY) throw new Error("Service configuration missing");
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init, headers: { ...serviceHeaders, ...(init.headers || {}) },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.message || "Database request failed");
    (error as Error & { code?: string }).code = body.code;
    throw error;
  }
  return body;
}

async function admin(req: Request) {
  const token = clean(req.headers.get("authorization"), 4096).replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` },
  });
  const user = await response.json().catch(() => ({}));
  if (!response.ok || !user.id || clean(user.email).toLowerCase() !== SUPER_ADMIN_EMAIL) return null;
  return { id: String(user.id), email: SUPER_ADMIN_EMAIL };
}

async function authenticatedUser(req: Request) {
  const token = clean(req.headers.get("authorization"), 4096).replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` },
  });
  const user = await response.json().catch(() => ({}));
  return response.ok && user.id ? { id: String(user.id), email: clean(user.email).toLowerCase() } : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method === "GET") {
    try {
      const token = new URL(req.url).searchParams.get("verify") || "";
      if (!/^[0-9a-f]{64}$/i.test(token)) return verificationPage("This verification link is invalid.", false);
      const hash = await hashToken(token);
      const rows = await rest(`school_signup_requests?email_verification_hash=eq.${hash}&status=in.(pending,rejected)&select=id,email_verification_expires_at&limit=1`);
      const request = rows[0];
      if (!request || new Date(request.email_verification_expires_at).getTime() <= Date.now()) {
        return verificationPage("This verification link has expired or was already used.", false);
      }
      const verified = await rest(`school_signup_requests?id=eq.${request.id}&status=in.(pending,rejected)&email_verification_hash=eq.${hash}`, {
        method: "PATCH", headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          email_verified_at: new Date().toISOString(),
          email_verification_hash: null, email_verification_expires_at: null,
        }),
      });
      return verificationPage(verified.length ? "Your email is verified." : "This verification link was already used.", verified.length > 0);
    } catch (error) {
      console.error("Verification failed", error);
      return verificationPage("Verification is temporarily unavailable.", false);
    }
  }
  if (req.method !== "POST") return respond({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const action = clean(body.action, 30);
    if (action === "submit") {
      if (clean(body.website, 200)) return respond({ success: true }); // Honeypot.
      const schoolName = clean(body.schoolName, 120);
      const ownerName = clean(body.ownerName, 100);
      const email = clean(body.email, 160).toLowerCase();
      const phone = clean(body.phone, 30);
      const city = clean(body.city, 90);
      const state = clean(body.state, 90);
      const requestedPlan = clean(body.requestedPlan, 20);
      const requestedExpiry = clean(body.requestedExpiry, 10);
      const password = String(body.password || "");
      const date = new Date(`${requestedExpiry}T12:00:00Z`);
      if (!schoolName || !ownerName || !city || !state || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        || !/^[+\d()\s-]{7,30}$/.test(phone) || !["Starter", "Growth", "Enterprise"].includes(requestedPlan)
        || !/^\d{4}-\d{2}-\d{2}$/.test(requestedExpiry) || Number.isNaN(date.valueOf())
        || date.toISOString().slice(0, 10) !== requestedExpiry || date <= new Date()
        || password.length < 10 || password.length > 72) {
        return respond({ error: "Complete all fields, choose a future validity date and a password of 10–72 characters." }, 400);
      }
      const verificationToken = randomToken();
      const rows = await rest("school_signup_requests", {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          school_name: schoolName, owner_name: ownerName, email, phone, city, state,
          student_count: clean(body.studentCount, 30), message: clean(body.message, 1000),
          requested_plan: requestedPlan, requested_expiry: requestedExpiry,
          email_verification_hash: await hashToken(verificationToken),
          email_verification_expires_at: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        }),
      });
      const requestId = rows[0]?.id;
      if (!requestId) throw new Error("Request could not be saved");
      let authUid = "";
      try {
        const created = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
          method: "POST", headers: serviceHeaders,
          body: JSON.stringify({
            email, password, email_confirm: true,
            user_metadata: { name: ownerName, full_name: ownerName, schoolName },
            app_metadata: { role: "pending_school_owner", signupRequestId: requestId },
          }),
        });
        const account = await created.json().catch(() => ({}));
        if (!created.ok || !account.id) {
          const conflict = created.status === 422 || created.status === 409;
          const error = new Error(conflict ? "This email already has a Schoolix login account." : "Could not reserve your account. Please try again.");
          (error as Error & { status?: number }).status = conflict ? 409 : 500;
          throw error;
        }
        authUid = String(account.id);
        await rest(`school_signup_requests?id=eq.${requestId}`, {
          method: "PATCH", body: JSON.stringify({
            auth_uid: authUid, password_selected_at: new Date().toISOString(),
          }),
        });
      } catch (error) {
        if (authUid) await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${authUid}`, {
          method: "DELETE", headers: serviceHeaders,
        }).catch((cleanupError) => console.error("Pending auth cleanup failed", cleanupError));
        await rest(`school_signup_requests?id=eq.${requestId}`, { method: "DELETE" })
          .catch((cleanupError) => console.error("Pending request cleanup failed", cleanupError));
        const status = (error as Error & { status?: number }).status || 500;
        return respond({ error: status === 409 ? (error as Error).message : "Could not submit your request. Please try again." }, status);
      }
      // Keep the application and restricted login if the mail provider is unavailable.
      let emailSent = false;
      try { await sendVerificationEmail(email, ownerName, schoolName, verificationToken); emailSent = true; }
      catch (error) { console.error("Verification email failed", error); }
      return respond({ success: true, requestId, verificationRequired: true, emailSent }, 201);
    }
    if (action === "myStatus") {
      const caller = await authenticatedUser(req);
      if (!caller) return respond({ error: "Please sign in again." }, 401);
      const rows = await rest(`school_signup_requests?auth_uid=eq.${encodeURIComponent(caller.id)}&email=eq.${encodeURIComponent(caller.email)}&select=school_name,owner_name,email,city,state,requested_plan,requested_expiry,status,review_note,reviewed_at,approved_plan,approved_expiry,created_at,email_verified_at,activated_at,password_set_at&order=created_at.desc&limit=1`);
      if (!rows.length) return respond({ error: "No application is linked to this login." }, 404);
      return respond({ application: rows[0] });
    }
    const caller = await admin(req);
    if (!caller) return respond({ error: "Super admin session required." }, 401);
    if (action === "list") {
      const fields = "id,school_name,owner_name,email,phone,city,state,student_count,message,requested_plan,requested_expiry,status,review_note,reviewed_at,provisioned_uid,approved_plan,approved_expiry,created_at,auth_uid,password_selected_at,email_verified_at,activated_at,password_set_at";
      const rows = await rest(`school_signup_requests?select=${fields}&order=created_at.desc&limit=200`);
      return respond({ requests: rows });
    }
    if (action === "resendVerification") {
      const id = clean(body.id, 40);
      if (!/^[0-9a-f-]{36}$/i.test(id)) return respond({ error: "Invalid request." }, 400);
      const rows = await rest(`school_signup_requests?id=eq.${id}&status=in.(pending,rejected)&select=*&limit=1`);
      const request = rows[0];
      if (!request || request.email_verified_at) return respond({ error: "Email is already verified or request is no longer pending." }, 409);
      const token = randomToken();
      const tokenHash = await hashToken(token);
      await rest(`school_signup_requests?id=eq.${id}&status=in.(pending,rejected)`, {
        method: "PATCH", body: JSON.stringify({
          email_verification_hash: tokenHash,
          email_verification_expires_at: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        }),
      });
      try { await sendVerificationEmail(clean(request.email), clean(request.owner_name), clean(request.school_name), token); }
      catch (error) {
        console.error("Verification email resend failed", error);
        await rest(`school_signup_requests?id=eq.${id}&email_verification_hash=eq.${tokenHash}`, {
          method: "PATCH", body: JSON.stringify({
            email_verification_hash: request.email_verification_hash,
            email_verification_expires_at: request.email_verification_expires_at,
          }),
        }).catch((restoreError) => console.error("Verification token restore failed", restoreError));
        return respond({ error: error instanceof BrevoDeliveryError ? error.message : "Email delivery is temporarily unavailable. Please retry." }, 503);
      }
      return respond({ success: true });
    }
    if (action === "resendDecision") {
      const id = clean(body.id, 40);
      if (!/^[0-9a-f-]{36}$/i.test(id)) return respond({ error: "Invalid request." }, 400);
      const rows = await rest(`school_signup_requests?id=eq.${id}&select=*&limit=1`);
      const request = rows[0];
      if (!request || !(request.status === "rejected" || (request.status === "approved" && request.activated_at))) {
        return respond({ error: "No completed decision is available to send." }, 409);
      }
      try { await sendDecisionEmail(request); }
      catch (error) {
        console.error("Decision email resend failed", error);
        return respond({ error: error instanceof BrevoDeliveryError ? error.message : "Email delivery is temporarily unavailable. Please retry." }, 503);
      }
      return respond({ success: true });
    }
    if (action === "approve" || action === "reject") {
      const id = clean(body.id, 40);
      if (!/^[0-9a-f-]{36}$/i.test(id)) return respond({ error: "Invalid request." }, 400);
      if (action === "reject" && !clean(body.note, 1000)) return respond({ error: "Enter a reason for rejection." }, 400);
      const update: Record<string, unknown> = {
        status: action === "approve" ? "approved" : "rejected",
        reviewed_by: caller.id, reviewed_at: new Date().toISOString(),
        review_note: clean(body.note, 1000),
      };
      if (action === "approve") {
        const uid = clean(body.uid, 80);
        const plan = clean(body.plan, 20);
        const expiry = clean(body.expiry, 10);
        if (!uid || !["Starter", "Growth", "Enterprise"].includes(plan) || !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) {
          return respond({ error: "Created school account, plan and expiry are required." }, 400);
        }
        const schoolRows = await rest(`schoolix_schools?id=eq.${encodeURIComponent(uid)}&select=id,email&limit=1`);
        const requestRows = await rest(`school_signup_requests?id=eq.${id}&select=email&limit=1`);
        if (!schoolRows[0] || schoolRows[0].email?.toLowerCase() !== requestRows[0]?.email?.toLowerCase()) {
          return respond({ error: "The school account does not match this request." }, 409);
        }
        const activations = await rest(`school_owner_activations?request_id=eq.${id}&auth_uid=eq.${encodeURIComponent(uid)}&select=token_hash&limit=1`);
        if (!activations.length) return respond({ error: "Create the owner's password setup link before approving." }, 409);
        update.provisioned_uid = uid;
        update.approved_plan = plan;
        update.approved_expiry = expiry;
      }
      const rows = await rest(`school_signup_requests?id=eq.${id}&status=eq.pending`, {
        method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(update),
      });
      if (!rows.length) return respond({ error: "This request has already been reviewed." }, 409);
      if (action === "reject") {
        // Keep the restricted applicant login so the owner can read the decision.
        let emailSent = false;
        try { await sendDecisionEmail(rows[0]); emailSent = true; }
        catch (error) { console.error("Rejection email failed", error); }
        return respond({ success: true, request: rows[0], emailSent });
      }
      return respond({ success: true, request: rows[0] });
    }
    return respond({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("school-signup-requests", error);
    if ((error as Error & { code?: string }).code === "23505") return respond({ error: "A pending request already exists for this email." }, 409);
    return respond({ error: "Request could not be completed. Please try again." }, 500);
  }
});
