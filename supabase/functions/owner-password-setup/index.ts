const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const serviceHeaders = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
};

async function rest(path: string, init: RequestInit = {}) {
  if (!SUPABASE_URL || !SERVICE_KEY) throw new Error("Service configuration missing");
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init, headers: { ...serviceHeaders, ...(init.headers || {}) },
  });
  const rows = await response.json().catch(() => []);
  if (!response.ok) throw new Error(rows.message || "Database request failed");
  return Array.isArray(rows) ? rows : [];
}

async function tokenHash(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function activeActivation(token: string) {
  if (!/^[0-9a-f]{64}$/i.test(token)) return null;
  const hash = await tokenHash(token);
  const activations = await rest(`school_owner_activations?token_hash=eq.${hash}&select=*&limit=1`);
  const activation = activations[0];
  if (!activation || activation.used_at || new Date(activation.expires_at).getTime() <= Date.now()) return null;
  const requests = await rest(`school_signup_requests?id=eq.${activation.request_id}&select=status,school_name,provisioned_uid,password_set_at&limit=1`);
  const request = requests[0];
  if (request?.status !== "approved" || request.password_set_at || request.provisioned_uid !== activation.auth_uid) return null;
  return { hash, activation, request };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return respond({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");
    const token = String(body.token || "");
    if (!["check", "complete"].includes(action)) return respond({ error: "Unknown action" }, 400);
    const valid = await activeActivation(token);
    if (!valid) return respond({ error: "This setup link has expired or has already been used." }, 410);
    if (action === "check") {
      return respond({ schoolName: valid.request.school_name, email: valid.activation.email });
    }
    const password = String(body.password || "");
    if (password.length < 10 || password.length > 72) {
      return respond({ error: "Choose a password between 10 and 72 characters." }, 400);
    }
    const claimed = await rest(`school_owner_activations?token_hash=eq.${valid.hash}&used_at=is.null&expires_at=gt.${encodeURIComponent(new Date().toISOString())}`, {
      method: "PATCH", headers: { Prefer: "return=representation" },
      body: JSON.stringify({ used_at: new Date().toISOString() }),
    });
    if (!claimed.length) return respond({ error: "This setup link has already been used." }, 410);
    const updateResponse = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${valid.activation.auth_uid}`, {
      method: "PUT", headers: serviceHeaders, body: JSON.stringify({ password }),
    });
    if (!updateResponse.ok) {
      await rest(`school_owner_activations?token_hash=eq.${valid.hash}`, {
        method: "PATCH", body: JSON.stringify({ used_at: null }),
      });
      throw new Error("Could not update owner password");
    }
    await rest(`school_owner_activations?request_id=eq.${valid.activation.request_id}&used_at=is.null`, {
      method: "PATCH", body: JSON.stringify({ used_at: new Date().toISOString() }),
    });
    await rest(`school_signup_requests?id=eq.${valid.activation.request_id}`, {
      method: "PATCH", body: JSON.stringify({ password_set_at: new Date().toISOString() }),
    });
    // The login is usable immediately; keep the profile marker in sync as a
    // best-effort update without making a completed password setup look failed.
    try {
      for (const path of [`users/${valid.activation.auth_uid}`, `schools/${valid.activation.auth_uid}`]) {
        const rows = await rest(`firestore_documents?path=eq.${encodeURIComponent(path)}&select=data&limit=1`);
        if (rows[0]?.data) await rest(`firestore_documents?path=eq.${encodeURIComponent(path)}`, {
          method: "PATCH", body: JSON.stringify({ data: { ...rows[0].data, passwordSetupRequired: false } }),
        });
      }
    } catch (error) { console.warn("Owner profile marker sync failed", error); }
    return respond({ success: true });
  } catch (error) {
    console.error("owner-password-setup", error);
    return respond({ error: "Password setup could not be completed. Please try again." }, 500);
  }
});
