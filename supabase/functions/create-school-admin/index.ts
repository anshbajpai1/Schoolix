import { planFeatures } from "../_shared/plan-policy.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const SUPER_ADMIN_EMAIL = "anshbajpai4@gmail.com";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function cleanText(value: unknown) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function normalizeEmail(value: unknown) {
  return cleanText(value).toLowerCase();
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function serviceHeaders(contentType = "application/json") {
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) throw new Error("Supabase service role is not configured");
  return {
    apikey: SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    "Content-Type": contentType,
  };
}

async function getCaller(req: Request) {
  const token = cleanText(req.headers.get("authorization")).replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("Super admin login required");
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.id) throw new Error("Super admin session is invalid or expired");
  const email = normalizeEmail(data.email);
  if (email !== SUPER_ADMIN_EMAIL) throw new Error("Only the authorized Super Admin can create schools");
  return { uid: String(data.id), email };
}

async function findUserByEmail(email: string) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?per_page=1000`, {
    headers: serviceHeaders(),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.msg || data.message || "Unable to check existing auth users");
  const users = Array.isArray(data.users) ? data.users : Array.isArray(data) ? data : [];
  return users.find((user: Record<string, unknown>) => normalizeEmail(user.email) === email) || null;
}

async function createAuthUser(email: string, password: string, adminName: string, schoolName: string, requestId = "") {
  const existing = await findUserByEmail(email);
  if (existing?.id) return {
    id: String(existing.id), alreadyExists: true,
    signupRequestId: cleanText((existing.app_metadata as Record<string, unknown> | undefined)?.signupRequestId),
  };

  const response = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: serviceHeaders(),
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        name: adminName,
        full_name: adminName,
        role: "admin",
        schoolName,
      },
      app_metadata: {
        role: "admin",
        ...(requestId ? { signupRequestId: requestId } : {}),
      },
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.id) throw new Error(data.msg || data.message || "Unable to create admin login");
  return { id: String(data.id), alreadyExists: false, signupRequestId: requestId };
}

async function upsert(table: string, payload: Record<string, unknown>, onConflict: string) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}?on_conflict=${encodeURIComponent(onConflict)}`, {
    method: "POST",
    headers: {
      ...serviceHeaders(),
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || data.msg || `Unable to save ${table}`);
  return data;
}

async function restRows(path: string, init: RequestInit = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { ...serviceHeaders(), ...(init.headers || {}) },
  });
  const rows = await response.json().catch(() => []);
  if (!response.ok) throw new Error(rows.message || "Unable to review school request");
  return Array.isArray(rows) ? rows : [];
}

function randomSecret() {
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

function ownerSetupBaseUrl(value: unknown) {
  const requested = cleanText(value);
  if (requested) {
    try {
      const url = new URL(requested);
      if ((["127.0.0.1", "localhost"].includes(url.hostname) && url.protocol === "http:")
        || (["schoolixerp2.netlify.app", "schoolixerp.netlify.app", "schoolix-48107.web.app", "schoolix-48107.firebaseapp.com"].includes(url.hostname) && url.protocol === "https:")) {
        return url.origin;
      }
    } catch { /* Use configured production URL. */ }
  }
  return "https://schoolixerp2.netlify.app";
}

async function emailOwnerSetup(email: string, ownerName: string, schoolName: string, link: string) {
  const apiKey = Deno.env.get("BREVO_API_KEY");
  if (!apiKey) throw new Error("Email service is not configured");
  const safeName = escapeHtml(ownerName);
  const safeSchool = escapeHtml(schoolName);
  const safeLink = escapeHtml(link);
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Schoolix", email: "schoolixteam@gmail.com" },
      to: [{ email }],
      subject: `Set your Schoolix password for ${schoolName}`,
      textContent: `Hello ${ownerName},\n\nYour school ${schoolName} has been approved on Schoolix. Choose your password using this link (valid for 48 hours):\n${link}\n\nAfter setting it, sign in to your school admin panel with ${email} and your new password.\n\nIf you did not request this account, please ignore this email.`,
      htmlContent: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;color:#172b4d"><h1 style="font-size:24px">Your Schoolix school is approved</h1><p>Hello ${safeName},</p><p><strong>${safeSchool}</strong> is ready. Choose your own password to activate your school admin account.</p><p><a href="${safeLink}" style="display:inline-block;padding:13px 18px;background:#2255bb;color:#fff;text-decoration:none;border-radius:6px">Set my password</a></p><p>This link expires in 48 hours. After setting your password, sign in with <strong>${escapeHtml(email)}</strong>.</p><p>If you did not request this account, ignore this email.</p></div>`,
    }),
  });
  if (!response.ok) throw new Error(`Email delivery failed (${response.status})`);
}

function firestoreRow(path: string, data: Record<string, unknown>, schoolId = "") {
  const parts = path.split("/");
  return {
    path,
    path_depth: parts.length,
    collection_name: parts.length === 2 ? parts[0] : parts.at(-2),
    document_id: parts.at(-1),
    school_id: schoolId || data.schoolId || data.adminId || null,
    data,
    updated_at: new Date().toISOString(),
  };
}

async function activateOwnerAccount(request: Record<string, any>) {
  const uid = cleanText(request.auth_uid);
  const requestId = cleanText(request.id);
  const email = normalizeEmail(request.email);
  if (!uid || !requestId || request.status !== "approved" || request.provisioned_uid !== uid) {
    throw new Error("Approved owner account is not ready for activation");
  }
  if (!request.email_verified_at) throw new Error("Owner email is not verified");
  const authResponse = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${uid}`, { headers: serviceHeaders() });
  const authAccount = await authResponse.json().catch(() => ({}));
  if (!authResponse.ok || normalizeEmail(authAccount.email) !== email
    || cleanText(authAccount.app_metadata?.signupRequestId) !== requestId) {
    throw new Error("Owner login does not match this school request");
  }
  const userRows = await restRows(`firestore_documents?path=eq.${encodeURIComponent(`users/${uid}`)}&select=data&limit=1`);
  const schoolRows = await restRows(`firestore_documents?path=eq.${encodeURIComponent(`schools/${uid}`)}&select=data&limit=1`);
  const userData = userRows[0]?.data;
  const schoolData = schoolRows[0]?.data;
  if (userData?.signupRequestId !== requestId || schoolData?.signupRequestId !== requestId) {
    throw new Error("School provisioning is incomplete");
  }
  const unbanResponse = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${uid}`, {
    method: "PUT", headers: serviceHeaders(),
    body: JSON.stringify({
      ban_duration: "none",
      app_metadata: { ...authAccount.app_metadata, role: "admin", signupRequestId: requestId },
    }),
  });
  const unbanned = await unbanResponse.json().catch(() => ({}));
  if (!unbanResponse.ok || (unbanned.banned_until && new Date(unbanned.banned_until).getTime() > Date.now())) {
    throw new Error("Owner login could not be activated");
  }
  const activeUser = { ...userData, access: true, passwordSetupRequired: false };
  const activeSchool = { ...schoolData, access: true, passwordSetupRequired: false };
  await upsert("schoolix_schools", {
    id: uid, name: activeSchool.schoolName || activeSchool.name, email,
    access: true, data: activeSchool, updated_at: new Date().toISOString(),
  }, "id");
  await upsert("schoolix_users", {
    id: uid, auth_uid: uid, school_id: uid, admin_id: uid,
    email, role: "admin", name: activeUser.name,
    access: true, data: activeUser, updated_at: new Date().toISOString(),
  }, "id");
  await upsert("firestore_documents", firestoreRow(`schools/${uid}`, activeSchool, uid), "path");
  await upsert("firestore_documents", firestoreRow(`users/${uid}`, activeUser, uid), "path");
  const activated = await restRows(`school_signup_requests?id=eq.${requestId}&status=eq.approved`, {
    method: "PATCH", headers: { Prefer: "return=representation" },
    body: JSON.stringify({ activated_at: new Date().toISOString() }),
  });
  if (!activated.length) throw new Error("Could not complete approval");
}

async function emailOwnerApproved(email: string, ownerName: string, schoolName: string, loginUrl: string) {
  const apiKey = Deno.env.get("BREVO_API_KEY");
  if (!apiKey) throw new Error("Email service is not configured");
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Schoolix", email: "schoolixteam@gmail.com" },
      to: [{ email }],
      subject: `${schoolName} is approved on Schoolix`,
      textContent: `Hello ${ownerName},\n\nYour school ${schoolName} has been approved on Schoolix. Sign in with ${email} and the password you chose when you sent your request:\n${loginUrl}\n\nIf you did not request this account, contact Schoolix support.`,
      htmlContent: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;color:#172b4d"><h1 style="font-size:24px">Your school is approved</h1><p>Hello ${escapeHtml(ownerName)},</p><p><strong>${escapeHtml(schoolName)}</strong> is ready on Schoolix.</p><p>Sign in with <strong>${escapeHtml(email)}</strong> and the password you chose in the request form.</p><p><a href="${escapeHtml(loginUrl)}" style="display:inline-block;padding:13px 18px;background:#2255bb;color:#fff;text-decoration:none;border-radius:6px">Open Schoolix login</a></p></div>`,
    }),
  });
  if (!response.ok) throw new Error(`Approval email failed (${response.status})`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const caller = await getCaller(req);
    const payload = await req.json().catch(() => ({}));
    if (cleanText(payload.action) === "deleteSchoolLogin") {
      const uid = cleanText(payload.uid);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uid) || uid === caller.uid) {
        return jsonResponse({ error: "Invalid school login" }, 400);
      }
      const profiles = await restRows(`schoolix_users?id=eq.${uid}&select=*&limit=1`);
      const profile = profiles[0];
      if (!profile || profile.role !== "admin" || profile.school_id !== uid || profile.auth_uid !== uid) {
        return jsonResponse({ error: "School admin login not found" }, 404);
      }
      const email = normalizeEmail(profile.email);
      if (!email || email === SUPER_ADMIN_EMAIL) return jsonResponse({ error: "Protected or invalid login" }, 403);
      const authResponse = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${uid}`, { headers: serviceHeaders() });
      const authUser = await authResponse.json().catch(() => ({}));
      if (!authResponse.ok || normalizeEmail(authUser.email) !== email) {
        return jsonResponse({ error: "Unable to verify the school login" }, 409);
      }
      // Block access before removing the authentication identity. Preserve school records.
      await restRows(`schoolix_schools?id=eq.${uid}`, { method: "PATCH", body: JSON.stringify({ access: false, email: null }) });
      const schools = await restRows(`firestore_documents?path=eq.${encodeURIComponent(`schools/${uid}`)}&select=data&limit=1`);
      if (schools[0]?.data) {
        const school = { ...schools[0].data, access: false, adminEmail: null };
        await restRows(`firestore_documents?path=eq.${encodeURIComponent(`schools/${uid}`)}`, {
          method: "PATCH", body: JSON.stringify({ data: school, updated_at: new Date().toISOString() }),
        });
        await restRows(`schoolix_schools?id=eq.${uid}`, { method: "PATCH", body: JSON.stringify({ data: school }) });
      }
      await restRows(`school_signup_requests?or=(auth_uid.eq.${uid},provisioned_uid.eq.${uid})`, { method: "DELETE" });
      const deleted = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${uid}`, { method: "DELETE", headers: serviceHeaders() });
      if (!deleted.ok) throw new Error("Authentication deletion failed. Contact support to finish removing this login.");
      await restRows(`firestore_documents?path=eq.${encodeURIComponent(`users/${uid}`)}`, { method: "DELETE" });
      await restRows(`schoolix_users?id=eq.${uid}`, { method: "DELETE" });
      return jsonResponse({ success: true });
    }
    if (cleanText(payload.action) === "finishOwnerApproval") {
      const requestId = cleanText(payload.requestId);
      if (!/^[0-9a-f-]{36}$/i.test(requestId)) return jsonResponse({ error: "Invalid school request" }, 400);
      const rows = await restRows(`school_signup_requests?id=eq.${requestId}&status=eq.approved&select=*&limit=1`);
      const request = rows[0];
      if (!request?.auth_uid) return jsonResponse({ error: "This request has no password chosen at signup" }, 409);
      if (!request.activated_at) await activateOwnerAccount(request);
      return jsonResponse({ success: true, uid: request.auth_uid });
    }
    if (cleanText(payload.action) === "resendOwnerSetup") {
      const requestId = cleanText(payload.requestId);
      if (!/^[0-9a-f-]{36}$/i.test(requestId)) return jsonResponse({ error: "Invalid school request" }, 400);
      const rows = await restRows(`school_signup_requests?id=eq.${requestId}&status=eq.approved&select=*&limit=1`);
      const request = rows[0];
      if (!request?.provisioned_uid) return jsonResponse({ error: "Approved school account not found" }, 404);
      if (request.auth_uid) return jsonResponse({ error: "Owner already chose a password at signup" }, 409);
      if (request.password_set_at) return jsonResponse({ error: "Owner has already set their password" }, 409);
      await restRows(`school_owner_activations?request_id=eq.${requestId}&used_at=is.null`, {
        method: "PATCH", body: JSON.stringify({ used_at: new Date().toISOString() }),
      });
      const token = randomSecret();
      await restRows("school_owner_activations", {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          token_hash: await hashToken(token), request_id: requestId,
          auth_uid: request.provisioned_uid, email: normalizeEmail(request.email),
          expires_at: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        }),
      });
      const activationUrl = `${ownerSetupBaseUrl(payload.erpOrigin)}/set-owner-password.html?token=${encodeURIComponent(token)}`;
      try {
        await emailOwnerSetup(normalizeEmail(request.email), cleanText(request.owner_name), cleanText(request.school_name), activationUrl);
        return jsonResponse({ success: true, inviteSent: true });
      } catch (emailError) {
        console.error("Owner setup resend email failed", emailError);
        return jsonResponse({ success: true, inviteSent: false, activationUrl });
      }
    }
    const schoolName = cleanText(payload.schoolName);
    const adminName = cleanText(payload.adminName);
    const email = normalizeEmail(payload.email);
    const requestId = cleanText(payload.requestId);
    const password = requestId ? randomSecret() : String(payload.password || "");
    const logoUrl = cleanText(payload.logoUrl);
    const schoolLogoUrl = cleanText(payload.schoolLogoUrl || logoUrl);
    const logoPublicId = cleanText(payload.logoPublicId);
    const rawSubscription = payload.subscription && typeof payload.subscription === "object" ? payload.subscription as Record<string, unknown> : {};
    const expiresAt = cleanText(rawSubscription.expiresAt);
    const subscription = {
      plan: cleanText(rawSubscription.plan) || "Growth",
      status: "active",
      expiresAt,
    };
    if (!["Starter", "Growth", "Enterprise"].includes(subscription.plan)) return jsonResponse({ error: "Invalid subscription plan" }, 400);
    const features = planFeatures(subscription.plan);

    if (!schoolName || !adminName || !email || !password) {
      return jsonResponse({ error: "Please fill all fields" }, 400);
    }
    if (!isEmail(email)) return jsonResponse({ error: "Enter a valid admin email" }, 400);
    if (password.length < 6) return jsonResponse({ error: "Password must be at least 6 characters" }, 400);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiresAt)) return jsonResponse({ error: "A valid licence expiry date is required" }, 400);
    const expiryDate = new Date(`${expiresAt}T12:00:00Z`);
    if (Number.isNaN(expiryDate.getTime()) || expiryDate.toISOString().slice(0, 10) !== expiresAt
      || new Date(`${expiresAt}T23:59:59Z`).getTime() < Date.now()) {
      return jsonResponse({ error: "Licence expiry must be today or later" }, 400);
    }

    let signupRequest: Record<string, any> | null = null;
    if (requestId) {
      if (!/^[0-9a-f-]{36}$/i.test(requestId)) return jsonResponse({ error: "Invalid school request" }, 400);
      const requests = await restRows(`school_signup_requests?id=eq.${requestId}&status=in.(pending,rejected)&select=*&limit=1`);
      signupRequest = requests[0] || null;
      if (!signupRequest) return jsonResponse({ error: "This school request cannot be approved again" }, 409);
      if (normalizeEmail(signupRequest.email) !== email) return jsonResponse({ error: "Request email does not match the school admin email" }, 409);
      if (signupRequest.auth_uid && !signupRequest.email_verified_at) {
        return jsonResponse({ error: "Owner must verify their email before approval" }, 409);
      }
    }

    const ownerChosePassword = Boolean(signupRequest?.auth_uid);
    let authUser;
    if (ownerChosePassword) {
      const pendingUid = cleanText(signupRequest?.auth_uid);
      const response = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${pendingUid}`, { headers: serviceHeaders() });
      const pendingAccount = await response.json().catch(() => ({}));
      if (!response.ok || normalizeEmail(pendingAccount.email) !== email
        || cleanText(pendingAccount.app_metadata?.signupRequestId) !== requestId) {
        return jsonResponse({ error: "Pending owner account does not match this request" }, 409);
      }
      authUser = { id: pendingUid, alreadyExists: true, signupRequestId: requestId };
    } else {
      authUser = await createAuthUser(email, password, adminName, schoolName, requestId);
    }
    const uid = authUser.id;
    if (!requestId && authUser.alreadyExists) return jsonResponse({ error: "This email already has a login account" }, 409);
    if (requestId && authUser.alreadyExists && !ownerChosePassword) {
      const provisioned = await restRows(`schoolix_schools?id=eq.${encodeURIComponent(uid)}&email=eq.${encodeURIComponent(email)}&select=data&limit=1`);
      if (authUser.signupRequestId !== requestId && provisioned[0]?.data?.signupRequestId !== requestId) {
        return jsonResponse({ error: "This email already belongs to another account" }, 409);
      }
    }
    const now = new Date().toISOString();
    const initialAccess = !ownerChosePassword;

    const userData = {
      uid,
      name: adminName,
      email,
      role: "admin",
      schoolName,
      logoUrl,
      schoolLogoUrl,
      logoPublicId,
      schoolId: uid,
      access: initialAccess,
      features,
      subscription,
      onboardingRequired: true,
      onboardingCompleted: false,
      onboardingVersion: 1,
      passwordSetupRequired: Boolean(requestId && !ownerChosePassword),
      ...(requestId ? { signupRequestId: requestId } : {}),
      createdBy: caller.uid,
      createdByEmail: caller.email,
      createdAt: now,
      updatedAt: now,
    };

    const schoolData = {
      schoolName,
      name: schoolName,
      adminName,
      adminEmail: email,
      logoUrl,
      schoolLogoUrl,
      logoPublicId,
      access: initialAccess,
      features,
      subscription,
      onboardingRequired: true,
      onboardingCompleted: false,
      onboardingVersion: 1,
      passwordSetupRequired: Boolean(requestId && !ownerChosePassword),
      ...(requestId ? { signupRequestId: requestId } : {}),
      createdAt: now,
      createdBy: caller.uid,
      createdByEmail: caller.email,
      updatedAt: now,
    };

    await upsert("firestore_documents", firestoreRow(`users/${uid}`, userData, uid), "path");
    await upsert("firestore_documents", firestoreRow(`schools/${uid}`, schoolData, uid), "path");
    await upsert("firestore_documents", firestoreRow(`schools/${uid}/config/branding`, {
      schoolName,
      logoUrl,
      schoolLogoUrl,
      logoPublicId,
      updatedAt: now,
      updatedBy: email,
    }, uid), "path");

    await upsert("schoolix_schools", {
      id: uid,
      name: schoolName,
      email,
      access: initialAccess,
      data: schoolData,
      updated_at: now,
    }, "id");

    await upsert("schoolix_users", {
      id: uid,
      auth_uid: uid,
      school_id: uid,
      admin_id: uid,
      email,
      role: "admin",
      name: adminName,
      access: initialAccess,
      data: userData,
      updated_at: now,
    }, "id");

    if (signupRequest && ownerChosePassword) {
      const reviewed = await restRows(`school_signup_requests?id=eq.${requestId}&status=eq.${signupRequest.status}`, {
        method: "PATCH", headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          status: "approved", reviewed_by: caller.uid, reviewed_at: now, review_note: null,
          provisioned_uid: uid, approved_plan: subscription.plan,
          approved_expiry: expiresAt,
        }),
      });
      if (!reviewed.length) throw new Error("Request was reviewed while account was being created");
      await activateOwnerAccount(reviewed[0]);
      let approvalEmailSent = false;
      try {
        await emailOwnerApproved(email, adminName, schoolName, `${ownerSetupBaseUrl(payload.erpOrigin)}/index.html`);
        approvalEmailSent = true;
      } catch (emailError) { console.error("School approval email failed", emailError); }
      return jsonResponse({
        success: true, uid, email, schoolName,
        passwordChosenAtSignup: true, approvalEmailSent,
      });
    }

    let inviteSent = false;
    let activationUrl = "";
    if (signupRequest) {
      await restRows(`school_owner_activations?request_id=eq.${requestId}&used_at=is.null`, {
        method: "PATCH", body: JSON.stringify({ used_at: new Date().toISOString() }),
      });
      const token = randomSecret();
      const tokenHash = await hashToken(token);
      await restRows("school_owner_activations", {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          token_hash: tokenHash, request_id: requestId, auth_uid: uid, email,
          expires_at: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        }),
      });
      const reviewed = await restRows(`school_signup_requests?id=eq.${requestId}&status=eq.${signupRequest.status}`, {
        method: "PATCH", headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          status: "approved", reviewed_by: caller.uid, reviewed_at: now, review_note: null,
          provisioned_uid: uid, approved_plan: subscription.plan,
          approved_expiry: expiresAt,
        }),
      });
      if (!reviewed.length) throw new Error("Request was reviewed while account was being created");
      activationUrl = `${ownerSetupBaseUrl(payload.erpOrigin)}/set-owner-password.html?token=${encodeURIComponent(token)}`;
      try {
        await emailOwnerSetup(email, adminName, schoolName, activationUrl);
        inviteSent = true;
      } catch (emailError) {
        console.error("Owner setup email failed", emailError);
      }
    }

    return jsonResponse({
      success: true,
      uid,
      email,
      schoolName,
      alreadyExists: authUser.alreadyExists,
      inviteSent,
      ...(!inviteSent && activationUrl ? { activationUrl } : {}),
    });
  } catch (error) {
    console.error("create-school-admin error", error);
    const message = error instanceof Error ? error.message : "Unable to create school admin";
    const status = /login|session/i.test(message) ? 401 : /authorized|Super Admin/i.test(message) ? 403 : 500;
    return jsonResponse({ error: message }, status);
  }
});
