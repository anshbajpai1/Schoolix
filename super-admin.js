import { ui, view, schoolId, showActivationLink } from "./super-admin-ui.js";

import { initializeApp }
  from "./firebase-compat.js";
import { getAuth, createUserWithEmailAndPassword, onAuthStateChanged, signOut }
  from "./firebase-compat.js";
import { SUPABASE_URL } from "./supabase-config.js";
import {
  getFirestore, doc, setDoc, collection,
  getDocs, updateDoc, deleteDoc, getDoc, query, where, limit
} from "./firebase-compat.js";

const firebaseConfig = {
  apiKey: "",
  authDomain: "schoolix-48107.firebaseapp.com",
  projectId: "schoolix-48107"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const adminCreatorApp = initializeApp(firebaseConfig, "superAdminCreatorApp");
const adminCreatorAuth = getAuth(adminCreatorApp);
const SUPER_ADMIN_EMAIL = "anshbajpai4@gmail.com";
const CREATE_SCHOOL_ADMIN_URL = `${SUPABASE_URL}/functions/v1/create-school-admin`;
const SIGNUP_REQUEST_URL = `${SUPABASE_URL}/functions/v1/school-signup-requests`;

// ---- FEATURE DEFINITIONS ----
const ICONS = {
  dashboard: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13h4v7H4v-7Zm6-9h4v16h-4V4Zm6 5h4v11h-4V9Z"/></svg>`,
  teachers: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8a8 8 0 0 1 16 0H4Z"/></svg>`,
  students: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 8l10 5 10-5-10-5Zm-7 9v4l7 4 7-4v-4l-7 3.5L5 12Z"/></svg>`,
  attendance: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v2h3v16H4V5h3V3Zm2 4H6v12h12V7h-3v2H9V7Zm1 6h6v2h-6v-2Z"/></svg>`,
  payroll: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4V6Zm2 2v8h12V8H6Zm6 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/></svg>`,
  library: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V4Zm2 0v14h10V6H7Zm2 4h6v2H9V8Z"/></svg>`,
  timetable: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h2v3h6V2h2v3h3v17H4V5h3V2Zm-1 8v10h12V10H6Zm2 2h3v3H8v-3Z"/></svg>`,
  transport: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12l2 5v8h-2a2 2 0 0 1-4 0h-4a2 2 0 0 1-4 0H4V9l2-5Zm1.2 2L6.4 8h11.2l-.8-2H7.2Z"/></svg>`,
  reports: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h7l2 2h7v12H4V5Zm3 8h10v-2H7v2Zm0 4h7v-2H7v2Z"/></svg>`,
  announcements: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l7 4V6l-7 4H4Zm13-1.5v7a4 4 0 0 0 0-7Z"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m19.4 13.5.1-1.5-.1-1.5 2-1.5-2-3.5-2.4 1a8 8 0 0 0-2.6-1.5L14 2h-4l-.4 2.5A8 8 0 0 0 7 6L4.6 5l-2 3.5 2 1.5-.1 1.5.1 1.5-2 1.5 2 3.5 2.4-1a8 8 0 0 0 2.6 1.5L10 22h4l.4-2.5A8 8 0 0 0 17 18l2.4 1 2-3.5-2-1.5ZM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z"/></svg>`
};

const FEATURES = [
  { key: "fees", label: "Fees", desc: "Fee collection and accounts", icon: ICONS.payroll, color: "rgba(34,197,94,0.12)" },
  { key: "studentPortal", label: "Student login", desc: "Student and parent portal access", icon: ICONS.students, color: "rgba(20,184,166,0.12)" },
  { key: "dashboard",      label: "Dashboard",      desc: "Main overview & stats",       icon: ICONS.dashboard, color: "rgba(59,110,248,0.12)"  },
  { key: "teachers",       label: "Teachers",        desc: "Teacher management module",   icon: ICONS.teachers, color: "rgba(59,130,246,0.12)" },
  { key: "students",       label: "Students",        desc: "Student records & profiles",  icon: ICONS.students, color: "rgba(20,184,166,0.12)"  },
  { key: "attendance",     label: "Attendance",      desc: "Daily attendance tracking",   icon: ICONS.attendance, color: "rgba(245,158,11,0.12)"  },
  { key: "payroll",        label: "Payroll",         desc: "Salary & payment processing", icon: ICONS.payroll, color: "rgba(34,197,94,0.12)"   },
  { key: "library",        label: "Library",         desc: "Books, issues and returns",    icon: ICONS.library, color: "rgba(14,165,233,0.12)"   },
  { key: "timetable",      label: "Timetable",       desc: "Class and teacher schedules",  icon: ICONS.timetable, color: "rgba(14,165,233,0.12)" },
  { key: "transport",      label: "Transport",       desc: "Vehicles, routes and tracking", icon: ICONS.transport, color: "rgba(132,204,22,0.12)" },
  { key: "reports",        label: "Reports",         desc: "Analytics & report exports",  icon: ICONS.reports, color: "rgba(239,68,68,0.12)"   },
  { key: "announcements",  label: "Announcements",   desc: "School-wide notices",         icon: ICONS.announcements, color: "rgba(59,130,246,0.12)"  },
  { key: "settings",       label: "Settings",        desc: "School config & branding",    icon: ICONS.settings, color: "rgba(100,116,139,0.12)" },
];
function applyPlanSelection(plan) {
  const growth = ["dashboard", "students", "fees", "teachers", "studentPortal", "attendance", "timetable", "reports", "announcements", "settings"];
  const starter = ["dashboard", "students", "fees"];
  FEATURES.forEach(feature => {
    const input = ui.getElementById("feat-" + feature.key);
    if (input) input.checked = plan === "Enterprise" || (plan === "Growth" ? growth : starter).includes(feature.key);
  });
  updateModuleCount();
}
ui.getElementById("subscriptionPlan")?.addEventListener("change", event => applyPlanSelection(event.target.value));
// ---- CURRENT MODAL STATE ----
let currentUID = null;
let currentData = null;
let modalRequestId = 0;
let signupInProgress = false;
let signupRequests = [];
let selectedSignupRequestId = "";
let requestRefreshTimer = null;
let schoolLoadRequestId = 0;

function prepareSignupRequest(item) {
  if (view !== "create") {
    location.href = "super-admin-create.html?request=" + encodeURIComponent(item.id);
    return;
  }
  selectedSignupRequestId = item.id;
  setRequestMode(true, Boolean(item.auth_uid));
  ui.getElementById("schoolName").value = item.school_name;
  ui.getElementById("adminName").value = item.owner_name;
  ui.getElementById("email").value = item.email;
  ui.getElementById("signupPlan").value = item.requested_plan;
  ui.getElementById("signupExpiry").value = item.requested_expiry;
  const context = ui.getElementById("selectedRequestContext");
  context.classList.add("visible");
  context.textContent = `${item.status === "rejected" ? "Reconsidering" : "Reviewing"} ${item.school_name}. Confirm the school details and licence before approving.${item.status === "rejected" && item.review_note ? ` Previous rejection reason: ${item.review_note}` : ""}`;
  ui.querySelector(".form-panel").scrollIntoView({ behavior: "smooth", block: "start" });
  ui.getElementById("schoolName").focus();
}

function setRequestMode(enabled, ownerChosePassword = false) {
  ui.getElementById("manualPasswordField").style.display = enabled ? "none" : "";
  ui.getElementById("password").required = !enabled;
  ui.getElementById("schoolFormTitle").textContent = enabled ? "Approve school request" : "Create school workspace";
  ui.getElementById("schoolFormDescription").textContent = enabled
    ? "Confirm the school details and subscription before activating access."
    : "Set up the school administrator, branding and first subscription in one step.";
  ui.querySelector(".submit-btn").textContent = enabled
    ? (ownerChosePassword ? "Approve & activate login" : "Approve & send password setup")
    : "Create Admin Account";
}
const CLOUDINARY_CLOUD_NAME = "fthnumnk";
const CLOUDINARY_UPLOAD_PRESET = "schoolix_student_photos";

function isoDate(value) {
  const date = toJsDate(value);
  return date ? date.toISOString().slice(0, 10) : "";
}

function defaultExpiryDate() {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 1);
  return date.toISOString().slice(0, 10);
}

function subscriptionState(data = {}) {
  const subscription = data.subscription || {};
  const expiresAt = isoDate(subscription.expiresAt || data.subscriptionExpiresAt);
  const status = String(subscription.status || "active").toLowerCase();
  const expired = Boolean(expiresAt && new Date(`${expiresAt}T23:59:59`).getTime() < Date.now());
  const blocked = ["suspended", "cancelled"].includes(status) || expired;
  return { plan: subscription.plan || "Growth", status: expired ? "expired" : status, expiresAt, expired, blocked };
}

function subscriptionLabel(data = {}) {
  const sub = subscriptionState(data);
  if (sub.status === "expired") return `Expired ${sub.expiresAt || ""}`.trim();
  if (sub.status === "suspended") return "Suspended";
  if (sub.status === "past_due") return "Payment due";
  if (sub.status === "cancelled") return "Cancelled";
  return `Active · expires ${sub.expiresAt || "not set"}`;
}

function normalizeEmail(value = "") {
  return String(value || "").trim().toLowerCase();
}

function isAuthorizedSuperAdmin(user) {
  return normalizeEmail(user?.email) === SUPER_ADMIN_EMAIL;
}

function redirectUnauthorized() {
  resetSchoolList("Super admin login required.");
  window.setTimeout(() => {
    window.location.replace("index.html?access_error=" + encodeURIComponent("Only the authorized Super Admin can access this page."));
  }, 250);
}

function escapeHtml(value = "") {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function requestAction(action, fields = {}) {
  const token = await auth.currentUser?.getIdToken(true);
  if (!token) throw new Error("Super admin session expired. Sign in again.");
  const response = await fetch(SIGNUP_REQUEST_URL, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action, ...fields })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Request could not be completed.");
  return result;
}

window.loadSignupRequests = async () => {
  if (!isAuthorizedSuperAdmin(auth.currentUser)) return;
  const list = ui.getElementById("signupRequestList");
  const draftNotes = new Map([...list.querySelectorAll(".request-note")].map(input => [input.id, input.value]));
  try {
    const result = await requestAction("list");
    signupRequests = Array.isArray(result.requests) ? result.requests : [];
    const pending = signupRequests.filter(item => item.status === "pending");
    if (selectedSignupRequestId && !signupRequests.some(item => item.id === selectedSignupRequestId && ["pending", "rejected"].includes(item.status))) {
      selectedSignupRequestId = "";
      setRequestMode(false);
      ui.getElementById("selectedRequestContext").classList.remove("visible");
    }
    const reviewed = signupRequests.filter(item => item.status !== "pending");
    ui.getElementById("requestCount").textContent = `${pending.length} pending`;
    ui.getElementById("requestPendingMetric").textContent = pending.length;
    ui.getElementById("requestReadyMetric").textContent = pending.filter(item => !item.auth_uid || item.email_verified_at).length;
    ui.getElementById("requestReviewedMetric").textContent = signupRequests.length - pending.length;
    list.innerHTML = pending.length ? pending.map(item => `
      <article class="request-card ${selectedSignupRequestId === item.id ? "request-selected" : ""}">
        <span class="request-status ${item.auth_uid && !item.email_verified_at ? "unverified" : ""}">${item.auth_uid ? (item.email_verified_at ? "Email verified" : "Email verification pending") : "Earlier request"}</span>
        <h3>${escapeHtml(item.school_name)}</h3>
        <div class="request-meta"><span>${escapeHtml(item.owner_name)}</span><span>${escapeHtml(item.email)}</span><span>${escapeHtml(item.phone)}</span><span>${escapeHtml(item.city)}, ${escapeHtml(item.state)}</span></div>
        <div class="request-details">Requested: <strong>${escapeHtml(item.requested_plan)}</strong> · validity until <strong>${escapeHtml(item.requested_expiry)}</strong>${item.student_count ? ` · ${escapeHtml(item.student_count)} students` : ""}<br>${escapeHtml(item.message || "")}</div>
        <input class="request-note" id="requestNote-${item.id}" maxlength="1000" placeholder="Rejection reason (required to reject)" aria-label="Rejection reason for ${escapeHtml(item.school_name)}">
        <div class="request-actions"><button class="request-approve" type="button" data-request-id="${item.id}" data-request-action="prepare" ${item.auth_uid && !item.email_verified_at ? "disabled title=\"Awaiting email verification\"" : ""}>Review & approve</button>${item.auth_uid && !item.email_verified_at ? `<button type="button" data-request-id="${item.id}" data-request-action="resendVerification">Resend verification</button>` : ""}<button type="button" data-request-id="${item.id}" data-request-action="reject">Reject request</button></div>
      </article>`).join("") : `<div class="request-empty">No pending school requests.</div>`;
    list.querySelectorAll(".request-note").forEach(input => { input.value = draftNotes.get(input.id) || ""; });
    ui.getElementById("reviewedRequestList").innerHTML = reviewed.length ? reviewed.map(item => `
      <article class="request-card">
        <span class="request-status ${item.status === "rejected" ? "rejected" : ""}">${escapeHtml(item.status)}</span>
        <h3>${escapeHtml(item.school_name)}</h3>
        <div class="request-meta"><span>${escapeHtml(item.owner_name)}</span><span>${escapeHtml(item.email)}</span><span>Validity: ${escapeHtml(item.approved_expiry || item.requested_expiry || "")}</span></div>
        ${item.status === "rejected" ? `<div class="request-state-note"><strong>Rejection reason</strong><p>${escapeHtml(item.review_note || "No reason was recorded for this earlier decision.")}</p></div>` : ""}
        ${item.status === "approved" && item.auth_uid && item.activated_at ? `<div class="request-state-note">Owner password chosen at signup · access active</div>` : ""}
        ${item.status === "approved" && item.auth_uid && !item.activated_at ? `<div class="request-actions"><button type="button" data-review-action="activate" data-request-id="${item.id}">Finish account activation</button></div>` : ""}
        ${item.status === "approved" && !item.auth_uid && !item.password_set_at ? `<div class="request-actions"><button type="button" data-review-action="resend" data-request-id="${item.id}">Resend password setup</button></div>` : ""}
        ${item.status === "rejected" ? `<div class="request-actions"><button type="button" class="request-approve" data-review-action="reconsider" data-request-id="${item.id}" ${item.auth_uid && !item.email_verified_at ? 'disabled title="Verify owner email first"' : ""}>Review & approve again</button>${item.auth_uid && !item.email_verified_at ? `<button type="button" data-review-action="verifyEmail" data-request-id="${item.id}">Resend verification</button>` : ""}<button type="button" data-review-action="decisionEmail" data-request-id="${item.id}">Resend decision email</button></div>` : ""}
        ${item.status === "approved" && item.activated_at ? `<div class="request-actions"><button type="button" data-review-action="decisionEmail" data-request-id="${item.id}">Resend approval email</button></div>` : ""}
      </article>`).join("") : `<div class="request-empty">No reviewed requests yet.</div>`;
    const requestedId = new URLSearchParams(location.search).get("request");
    if (view === "create" && requestedId) {
      const requested = signupRequests.find(item => item.id === requestedId && ["pending", "rejected"].includes(item.status));
      history.replaceState(null, "", location.pathname);
      if (requested) prepareSignupRequest(requested);
      else showToast("This request is no longer available for approval.", "error");
    }
  } catch (error) {
    list.innerHTML = `<div class="request-empty">${escapeHtml(error.message || "Unable to load requests.")}</div>`;
    ui.getElementById("reviewedRequestList").innerHTML = "";
  }
};

ui.getElementById("reviewedRequestList").addEventListener("click", async event => {
  const button = event.target.closest("button[data-review-action]");
  if (!button) return;
  if (button.dataset.reviewAction === "reconsider") {
    const item = signupRequests.find(request => request.id === button.dataset.requestId && request.status === "rejected");
    if (item) prepareSignupRequest(item);
    return;
  }
  button.disabled = true;
  try {
    if (button.dataset.reviewAction === "verifyEmail") {
      await requestAction("resendVerification", { id: button.dataset.requestId });
      showToast("Verification email sent.");
      return;
    }
    if (button.dataset.reviewAction === "decisionEmail") {
      await requestAction("resendDecision", { id: button.dataset.requestId });
      showToast("Decision email sent.");
      return;
    }
    if (button.dataset.reviewAction === "cleanup") {
      await requestAction("cleanupRejected", { id: button.dataset.requestId });
      showToast("Pending login released.");
      loadSignupRequests();
      return;
    }
    const token = await auth.currentUser?.getIdToken(true);
    if (!token) throw new Error("Super admin session expired. Sign in again.");
    const response = await fetch(CREATE_SCHOOL_ADMIN_URL, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        action: button.dataset.reviewAction === "activate" ? "finishOwnerApproval" : "resendOwnerSetup",
        requestId: button.dataset.requestId, erpOrigin: window.location.origin
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) throw new Error(result.error || "Could not complete the request.");
    if (button.dataset.reviewAction === "activate") {
      showToast("School access activated.");
      loadSignupRequests();
      loadSchools();
      return;
    }
    if (!result.inviteSent && result.activationUrl) {
      ui.getElementById("ownerActivationUrl").value = result.activationUrl;
      showActivationLink();
      ui.getElementById("ownerActivationFallback").classList.add("visible");
      ui.querySelector(".form-panel").scrollIntoView({ behavior: "smooth", block: "start" });
    }
    showToast(result.inviteSent ? "Password setup email sent again." : "Share the setup link shown below.");
  } catch (error) { showToast(error.message, "error"); }
  finally { button.disabled = false; }
});

ui.getElementById("signupRequestList").addEventListener("click", async event => {
  const button = event.target.closest("button[data-request-action]");
  if (!button) return;
  const item = signupRequests.find(request => request.id === button.dataset.requestId && request.status === "pending");
  if (!item) return;
  if (button.dataset.requestAction === "resendVerification") {
    button.disabled = true;
    try {
      await requestAction("resendVerification", { id: item.id });
      showToast("Verification email sent again.");
    } catch (error) { showToast(error.message, "error"); }
    finally { button.disabled = false; }
    return;
  }
  if (button.dataset.requestAction === "prepare") {
    prepareSignupRequest(item);
  } else {
    button.disabled = true;
    try {
      const note = ui.getElementById(`requestNote-${item.id}`).value.trim();
      if (!note) {
        showToast("Enter a rejection reason first.", "error");
        ui.getElementById(`requestNote-${item.id}`).focus();
        button.disabled = false;
        return;
      }
      const review = await requestAction("reject", { id: item.id, note });
      if (selectedSignupRequestId === item.id) {
        selectedSignupRequestId = "";
        ui.getElementById("selectedRequestContext").classList.remove("visible");
        setRequestMode(false);
      }
      showToast(review.emailSent ? "Request rejected. Reason emailed to the school." : "Request rejected. Email failed; use Resend decision email.", review.emailSent ? "success" : "error");
      loadSignupRequests();
    } catch (error) { showToast(error.message, "error"); button.disabled = false; }
  }
});

function jsString(value = "") {
  return String(value ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, " ");
}

function renderLogo(url = "", fallback = "S") {
  const safeUrl = String(url || "").trim();
  return safeUrl ? `<img src="${escapeHtml(safeUrl)}" alt="School logo">` : escapeHtml(fallback || "S");
}

window.previewSchoolLogo = (event) => {
  const file = event.target.files?.[0];
  const preview = ui.getElementById("schoolLogoPreview");
  if (!preview) return;
  if (!file) {
    preview.textContent = "LOGO";
    return;
  }
  preview.innerHTML = `<img src="${URL.createObjectURL(file)}" alt="School logo preview">`;
};

async function uploadSchoolLogo(file, schoolName) {
  if (!file) return { logoUrl: "", logoPublicId: "" };
  if (!file.type.startsWith("image/")) throw new Error("Please select an image file for school logo.");
  if (file.size > 5 * 1024 * 1024) throw new Error("School logo must be under 5 MB.");
  const form = new FormData();
  form.append("file", file);
  form.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  form.append("folder", "schoolix/school_logos");
  form.append("public_id", `${schoolName.replace(/[^a-zA-Z0-9_-]/g, "_")}_${Date.now()}`);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CLOUD_NAME)}/image/upload`, {
    method: "POST",
    body: form
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || "School logo upload failed.");
  return { logoUrl: data.secure_url || data.url || "", logoPublicId: data.public_id || "" };
}

// ---- TOAST ----
function showToast(msg, type = "success") {
  const t = ui.getElementById("toast");
  t.textContent = msg;
  t.className = "toast " + type + " show";
  setTimeout(() => t.className = "toast", 2800);
}

window.logoutSuperAdmin = async () => {
  try {
    await signOut(auth);
    window.location.replace("index.html");
  } catch (error) {
    showToast(error.message || "Unable to logout.", "error");
  }
};

// ---- INITIALS ----
function initials(name = "") {
  return name.trim().split(" ").slice(0,2).map(w => w[0]?.toUpperCase() || "").join("");
}

// ---- SIGNUP ----
window.signup = async () => {
  if (!isAuthorizedSuperAdmin(auth.currentUser)) {
    showToast("Only authorized Super Admin can create schools.", "error");
    return;
  }
  if (signupInProgress) return;
  const schoolName = ui.getElementById("schoolName").value.trim();
  const adminName  = ui.getElementById("adminName").value.trim();
  const email      = normalizeEmail(ui.getElementById("email").value);
  const password   = ui.getElementById("password").value;
  const requestId = selectedSignupRequestId;
  const logoFile   = ui.getElementById("schoolLogo")?.files?.[0] || null;
  const plan = ui.getElementById("signupPlan").value;
  const expiresAt = ui.getElementById("signupExpiry").value;

  if (!schoolName || !adminName || !email || (!requestId && !password)) {
    showToast("Please fill all fields", "error"); return;
  }
  if (!requestId && password.length < 6) {
    showToast("Password must be at least 6 characters", "error"); return;
  }
  if (!expiresAt) {
    showToast("Please set the school licence expiry date", "error"); return;
  }
  const selectedRequest = signupRequests.find(item => item.id === selectedSignupRequestId);
  if (selectedRequest && selectedRequest.email.toLowerCase() !== email) {
    showToast("Use the owner's requested email for this approval.", "error"); return;
  }

  const btn = ui.querySelector(".submit-btn");
  btn.textContent = "Creating...";
  btn.disabled = true;
  signupInProgress = true;

  try {
    const existing = await getDocs(query(collection(db, "users"), where("email", "==", email), limit(1)));
    if (!requestId && !existing.empty) {
      showToast("This admin email already has a school account.", "error");
      return;
    }

    // Match the provisioning service when creating the local school records.
    const defaultFeatures = {};
    const enabled = plan === "Enterprise" ? FEATURES.map(f => f.key) : plan === "Growth"
      ? ["dashboard", "students", "fees", "teachers", "studentPortal", "attendance", "timetable", "reports", "announcements", "settings"]
      : ["dashboard", "students", "fees"];
    FEATURES.forEach(f => defaultFeatures[f.key] = enabled.includes(f.key));

    const logoUpload = await uploadSchoolLogo(logoFile, schoolName);
    const token = await auth.currentUser?.getIdToken(true);
    if (!token) throw new Error("Super admin session expired. Please login again.");
    const response = await fetch(CREATE_SCHOOL_ADMIN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({
        schoolName,
        adminName,
        email,
        ...(!requestId ? { password } : {}),
        ...(requestId ? { requestId, erpOrigin: window.location.origin } : {}),
        logoUrl: logoUpload.logoUrl,
        schoolLogoUrl: logoUpload.logoUrl,
        logoPublicId: logoUpload.logoPublicId,
        features: defaultFeatures,
        subscription: { plan, status: "active", expiresAt }
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) throw new Error(result.error || "Unable to create admin account.");

    if (!requestId) {
    await setDoc(doc(db, "schools", result.uid), {
      schoolName,
      name: schoolName,
      adminName,
      adminEmail: email,
      logoUrl: logoUpload.logoUrl,
      schoolLogoUrl: logoUpload.logoUrl,
      logoPublicId: logoUpload.logoPublicId,
      access: true,
      features: defaultFeatures,
      subscription: { plan, status: "active", expiresAt },
      onboardingRequired: true,
      onboardingCompleted: false,
      onboardingVersion: 1,
      createdAt: new Date(),
      createdBy: auth.currentUser?.uid || "",
      createdByEmail: SUPER_ADMIN_EMAIL
    }, { merge: true });
    await setDoc(doc(db, "users", result.uid), {
      access: true,
      features: defaultFeatures,
      subscription: { plan, status: "active", expiresAt },
      updatedAt: new Date()
    }, { merge: true });
    }

    if (requestId) {
      selectedSignupRequestId = "";
      setRequestMode(false);
      ui.getElementById("selectedRequestContext").classList.remove("visible");
      if (!result.inviteSent && result.activationUrl) {
        ui.getElementById("ownerActivationUrl").value = result.activationUrl;
      showActivationLink();
        ui.getElementById("ownerActivationFallback").classList.add("visible");
      } else {
        ui.getElementById("ownerActivationFallback").classList.remove("visible");
      }
      loadSignupRequests();
    }
    showToast(requestId
      ? (result.passwordChosenAtSignup
        ? (result.approvalEmailSent ? `Approved ${schoolName}. Approval email sent.` : `Approved ${schoolName}. Email failed; use Resend approval email.`)
        : (result.inviteSent ? `Approved ${schoolName}; password setup email sent.` : `Approved ${schoolName}; share the setup link below.`))
      : `Admin created for ${schoolName}`);
    ["schoolName","adminName","email","password"].forEach(id => ui.getElementById(id).value = "");
    ui.getElementById("signupExpiry").value = defaultExpiryDate();
    const logoInput = ui.getElementById("schoolLogo");
    if (logoInput) logoInput.value = "";
    const logoPreview = ui.getElementById("schoolLogoPreview");
    if (logoPreview) logoPreview.textContent = "LOGO";
    loadSchools();
  } catch(e) {
    showToast(e.message, "error");
    if (requestId) loadSignupRequests();
  } finally {
    await signOut(adminCreatorAuth).catch(() => {});
    signupInProgress = false;
    btn.textContent = selectedSignupRequestId
      ? (selectedRequest?.auth_uid ? "Approve & activate login" : "Approve & send password setup")
      : "Create Admin Account";
    btn.disabled = false;
  }
};

function resetSchoolList(message = "Loading...") {
  const list = ui.getElementById("schoolList");
  const countBadge = ui.getElementById("schoolCount");
  countBadge.textContent = "0 schools";
  list.innerHTML = `<div class="empty-state">${message}</div>`;
}

function toJsDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  if (typeof value.seconds === "number") return new Date(value.seconds * 1000);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isToday(value) {
  const date = toJsDate(value);
  if (!date) return false;
  const today = new Date();
  return date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();
}

async function countCollection(pathParts) {
  try {
    const snap = await getDocs(collection(db, ...pathParts));
    return snap.size;
  } catch (_) {
    return 0;
  }
}

function teacherCountKey(data = {}, fallbackId = "") {
  return String(
    data.authUid ||
    data.uid ||
    data.teacherId ||
    data.email ||
    fallbackId ||
    ""
  ).trim().toLowerCase();
}

async function countTeachersForSchool(uid, teachersSnap) {
  const teacherKeys = new Set();
  (teachersSnap.docs || []).forEach((item) => {
    const key = teacherCountKey(item.data?.() || {}, item.id);
    if (key) teacherKeys.add(key);
  });

  const userQueries = ["teacher", "teachers"].flatMap((teacherRole) => [
    query(collection(db, "users"), where("role", "==", teacherRole), where("adminId", "==", uid)),
    query(collection(db, "users"), where("role", "==", teacherRole), where("schoolId", "==", uid)),
    query(collection(db, "users"), where("role", "==", teacherRole), where("adminUID", "==", uid)),
    query(collection(db, "users"), where("role", "==", teacherRole), where("adminUid", "==", uid))
  ]);

  const userSnaps = await Promise.all(userQueries.map((teacherQuery) => getDocs(teacherQuery).catch(() => ({ docs: [] }))));
  userSnaps.forEach((snap) => {
    (snap.docs || []).forEach((item) => {
      const data = item.data?.() || {};
      const key = teacherCountKey(data, item.id);
      if (key) teacherKeys.add(key);
    });
  });

  return teacherKeys.size;
}

async function loadSchoolMetrics(uid) {
  const [
    studentsSnap,
    teachersSnap,
    attendanceSnap,
    feesSnap,
    reportsSnap,
    notificationsSnap,
    devicesSnap,
    accountsSnap
  ] = await Promise.all([
    getDocs(collection(db, "schools", uid, "students")).catch(() => ({ docs: [], size: 0 })),
    getDocs(collection(db, "schools", uid, "teachers")).catch(() => ({ docs: [], size: 0 })),
    getDocs(collection(db, "schools", uid, "attendance")).catch(() => ({ docs: [], size: 0 })),
    getDocs(collection(db, "schools", uid, "fees")).catch(() => ({ docs: [], size: 0 })),
    getDocs(collection(db, "schools", uid, "reportCards")).catch(() => ({ docs: [], size: 0 })),
    getDocs(collection(db, "schools", uid, "notifications")).catch(() => ({ docs: [], size: 0 })),
    getDocs(collection(db, "schools", uid, "notificationDevices")).catch(() => ({ docs: [], size: 0 })),
    getDocs(collection(db, "schools", uid, "accounts")).catch(() => ({ docs: [], size: 0 }))
  ]);
  const attendanceRows = attendanceSnap.docs.map((item) => item.data());
  const notificationRows = notificationsSnap.docs.map((item) => item.data());
  const todayAttendance = attendanceRows.filter((item) => isToday(item.date || item.timestamp || item.createdAt));
  const todayAbsent = todayAttendance.filter((item) => String(item.status || "").toLowerCase() === "absent");
  const todayEmails = attendanceRows.filter((item) => item.absenceEmailSent === true && isToday(item.absenceEmailSentAt || item.timestamp || item.date));
  const todayNotifications = notificationRows.filter((item) => isToday(item.createdAt));
  const writeEstimate = todayAttendance.length + todayNotifications.length + todayEmails.length;
  const teacherCount = await countTeachersForSchool(uid, teachersSnap);
  return {
    students: studentsSnap.size,
    teachers: teacherCount,
    attendance: attendanceSnap.size,
    todayAttendance: todayAttendance.length,
    todayAbsent: todayAbsent.length,
    todayEmails: todayEmails.length,
    fees: feesSnap.size,
    reports: reportsSnap.size,
    notifications: notificationsSnap.size,
    todayNotifications: todayNotifications.length,
    devices: devicesSnap.size,
    accounts: accountsSnap.size,
    writeEstimate
  };
}

function renderInsightGrid(metrics = {}) {
  const rows = [
    ["Students", metrics.students || 0],
    ["Teachers", metrics.teachers || 0],
    ["Today attendance", metrics.todayAttendance || 0],
    ["Today absent", metrics.todayAbsent || 0],
    ["Emails today", metrics.todayEmails || 0],
    ["Push today", metrics.todayNotifications || 0],
    ["Reports", metrics.reports || 0],
    ["Fee records", metrics.fees || 0],
    ["Devices", metrics.devices || 0],
    ["Accounts", metrics.accounts || 0],
    ["Audit writes est.", metrics.writeEstimate || 0],
    ["Total attendance", metrics.attendance || 0]
  ];
  return rows.map(([label, value]) => `<div class="insight-card"><span>${label}</span><strong>${Number(value || 0).toLocaleString("en-IN")}</strong></div>`).join("");
}

function updatePortfolioSummary(schools = []) {
  const active = schools.filter((school) => school.access !== false && !subscriptionState(school).blocked).length;
  const attention = schools.filter((school) => {
    const state = subscriptionState(school);
    return state.status === "past_due" || state.expired || state.blocked || school.access === false;
  }).length;
  [
    ["summaryTotal", schools.length],
    ["summaryActive", active],
    ["summaryAttention", attention]
  ].forEach(([id, value]) => {
    const metric = ui.getElementById(id);
    metric.textContent = value.toLocaleString("en-IN");
    metric.classList.remove("metric-loading");
    metric.removeAttribute("aria-label");
  });
}

function setPortfolioUnavailable() {
  ["summaryTotal", "summaryActive", "summaryAttention"].forEach((id) => {
    const metric = ui.getElementById(id);
    metric.textContent = "\u2014";
    metric.classList.remove("metric-loading");
    metric.removeAttribute("aria-label");
  });
  const countBadge = ui.getElementById("schoolCount");
  countBadge.textContent = "Unavailable";
  countBadge.classList.remove("is-loading");
  countBadge.setAttribute("aria-busy", "false");
}

function applySchoolFilters() {
  const search = String(ui.getElementById("schoolSearch")?.value || "").trim().toLowerCase();
  const filter = String(ui.getElementById("schoolStatusFilter")?.value || "all");
  ui.querySelectorAll(".school-card").forEach((card) => {
    const matchesSearch = !search || String(card.dataset.search || "").includes(search);
    const matchesStatus = filter === "all" || card.dataset.status === filter;
    card.hidden = !(matchesSearch && matchesStatus);
  });
}

// ---- LOAD SCHOOLS ----
async function loadSchools() {
  const list = ui.getElementById("schoolList");
  const countBadge = ui.getElementById("schoolCount");
  const requestId = ++schoolLoadRequestId;
  countBadge.setAttribute("aria-busy", "true");
  if (!list.querySelector(".school-card")) {
    list.innerHTML = `<div class="empty-state">Loading schools…</div>`;
  }

  try {
    const snap = await getDocs(collection(db, "users"));
    if (requestId !== schoolLoadRequestId) return;
    const schools = [];
    snap.forEach(d => {
      const data = d.data();
      if (data.schoolName && String(data.role || "").toLowerCase() === "admin") schools.push({ uid: d.id, ...data });
    });

    countBadge.textContent = schools.length + " school" + (schools.length !== 1 ? "s" : "");
    countBadge.classList.remove("is-loading");
    countBadge.setAttribute("aria-busy", "false");
    updatePortfolioSummary(schools);

    if (!schools.length) {
      list.innerHTML = `<div class="empty-state">No schools registered yet.</div>`;
      return;
    }

    list.innerHTML = schools.map(s => {
      const subscription = subscriptionState(s);
      const on = s.access !== false && !subscription.blocked;
      const portfolioStatus = !on ? "blocked" : (subscription.status === "past_due" ? "attention" : "active");
      const ini = initials(s.schoolName);
      const featOn = s.features ? Object.values(s.features).filter(Boolean).length : FEATURES.length;
      return `
      <div class="school-card" id="card-${s.uid}" data-status="${portfolioStatus}" data-search="${escapeHtml(`${s.schoolName || ""} ${s.email || ""} ${s.adminEmail || ""}`).toLowerCase()}">
        <div class="card-main">
          <div class="school-avatar">${renderLogo(s.logoUrl || s.schoolLogoUrl || "", ini)}</div>
          <div class="card-info">
            <div class="card-name">${escapeHtml(s.schoolName)}</div>
            <div class="card-meta">
              <span class="status-dot ${on ? 'on' : 'off'}"></span>
              ${on ? "Access Enabled" : "Access blocked"} &nbsp;|&nbsp;
              ${featOn}/${FEATURES.length} modules
            </div>
            <div class="card-meta" style="margin-top:4px;color:${subscription.blocked ? '#f87171' : '#94a3b8'}">${escapeHtml(subscriptionLabel(s))}</div>
          </div>
        </div>
        <div class="school-card-stats">
          <div class="school-card-stat"><strong class="metric-loading" data-school-metric="students" aria-label="Loading student count"><span class="metric-skeleton" aria-hidden="true"></span></strong><span>Students</span></div>
          <div class="school-card-stat"><strong class="metric-loading" data-school-metric="teachers" aria-label="Loading teacher count"><span class="metric-skeleton" aria-hidden="true"></span></strong><span>Teachers</span></div>
          <div class="school-card-stat"><strong class="metric-loading" data-school-metric="todayEmails" aria-label="Loading email count"><span class="metric-skeleton" aria-hidden="true"></span></strong><span>Mails today</span></div>
          <div class="school-card-stat"><strong class="metric-loading" data-school-metric="writeEstimate" aria-label="Loading operations count"><span class="metric-skeleton" aria-hidden="true"></span></strong><span>Ops today</span></div>
        </div>
        <div class="card-actions">
          <button class="btn ${on ? 'btn-toggle-on' : 'btn-toggle-off'}"
            onclick="quickToggle('${s.uid}', ${on})">
            ${on ? "Disable" : "Enable"}
          </button>
          <button class="btn btn-features"
            onclick="openModal('${s.uid}')">
            Manage school
          </button>
          <button class="btn btn-delete"
            onclick="deleteSchool('${s.uid}', '${jsString(s.schoolName)}')">
            Delete
          </button>
        </div>
      </div>`;
    }).join("");
    applySchoolFilters();
    void loadSchoolCardMetrics(schools, requestId);
  } catch(e) {
    if (requestId !== schoolLoadRequestId) return;
    setPortfolioUnavailable();
    list.innerHTML = `<div class="empty-state">Failed to load schools.</div>`;
    console.error(e);
  }
}

async function loadSchoolCardMetrics(schools, requestId) {
  const batchSize = 3;
  for (let start = 0; start < schools.length; start += batchSize) {
    const batch = schools.slice(start, start + batchSize);
    const results = await Promise.all(batch.map(async (school) => {
      try {
        return [school.uid, await loadSchoolMetrics(school.uid)];
      } catch (_) {
        return [school.uid, null];
      }
    }));
    if (requestId !== schoolLoadRequestId) return;
    results.forEach(([uid, metrics]) => {
      const card = ui.getElementById(`card-${uid}`);
      if (!card) return;
      card.querySelectorAll("[data-school-metric]").forEach((metric) => {
        const key = metric.dataset.schoolMetric;
        metric.textContent = metrics ? Number(metrics[key] || 0).toLocaleString("en-IN") : "\u2014";
        metric.classList.remove("metric-loading");
        metric.removeAttribute("aria-label");
      });
    });
  }
}

// ---- QUICK TOGGLE ACCESS ----
window.quickToggle = async (uid, currentAccess) => {
  if (!isAuthorizedSuperAdmin(auth.currentUser)) return showToast("Unauthorized access.", "error");
  try {
    await updateDoc(doc(db, "users", uid), { access: !currentAccess });
    await setDoc(doc(db, "schools", uid), { access: !currentAccess, updatedAt: new Date() }, { merge: true });
    showToast(currentAccess ? "Access disabled" : "Access enabled");
    loadSchools();
  } catch(e) { showToast(e.message, "error"); }
};

// ---- OPEN MODAL ----
window.openModal = async (uid) => {
  if (!schoolId || !["school", "billing", "modules"].includes(view)) {
    const destination = view === "billing" ? "super-admin-billing.html" : view === "modules" ? "super-admin-modules.html" : "super-admin-school.html";
    location.href = destination + "?school=" + encodeURIComponent(uid); return;
  }
  if (!isAuthorizedSuperAdmin(auth.currentUser)) return showToast("Unauthorized access.", "error");
  const requestId = ++modalRequestId;
  currentUID = uid;
  currentData = null;
  const modal = ui.getElementById("featureModal");
  const saveButton = ui.getElementById("manageSchoolSaveButton");
  modal.setAttribute("aria-busy", "true");
  modal.classList.add("open");
  saveButton.disabled = true;
  ui.getElementById("modalSchoolName").textContent = "Loading school...";
  ui.getElementById("modalSchoolEmail").textContent = "Fetching settings";
  ui.getElementById("modalSchoolLogo").textContent = "...";
  ui.getElementById("modalSchoolHealth").textContent = "Loading live school metrics...";
  ui.getElementById("schoolInsightGrid").innerHTML = `<div class="manage-school-loading"><span></span><span></span></div>`;
  ui.getElementById("featuresGrid").innerHTML = `<div class="manage-school-loading"><span></span><span></span><span></span></div>`;
  ui.getElementById("moduleCount").textContent = "Loading modules...";
  ui.getElementById("subscriptionSummary").textContent = "Loading subscription...";
  ui.getElementById("billingHistory").innerHTML = `<div class="billing-empty">Loading records...</div>`;
  requestAnimationFrame(() => ui.querySelector("#featureModal > .modal")?.focus());
  try {
    const [snap, schoolSnap] = await Promise.all([
      getDoc(doc(db, "users", uid)),
      getDoc(doc(db, "schools", uid)).catch(() => null)
    ]);
    if (requestId !== modalRequestId || currentUID !== uid) return;
    if (!snap.exists()) { showToast("School not found", "error"); closeModal(); return; }
    currentData = { ...(schoolSnap?.exists?.() ? schoolSnap.data() : {}), ...snap.data() };

    ui.getElementById("modalSchoolName").textContent = currentData.schoolName;
    ui.getElementById("modalSchoolEmail").textContent = currentData.email;
    ui.getElementById("modalSchoolLogo").innerHTML = renderLogo(currentData.logoUrl || currentData.schoolLogoUrl || "", initials(currentData.schoolName));
    ui.getElementById("schoolInsightGrid").innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Loading live metrics...</div>`;
    ui.getElementById("modalSchoolHealth").textContent = "Loading live school metrics...";
    loadSchoolMetrics(uid).then((metrics) => {
      if (requestId !== modalRequestId || currentUID !== uid) return;
      ui.getElementById("schoolInsightGrid").innerHTML = renderInsightGrid(metrics);
      ui.getElementById("modalSchoolHealth").textContent =
        `${metrics.students} students, ${metrics.teachers} teachers, ${metrics.todayEmails} mails today, ${metrics.writeEstimate} estimated app writes today`;
    }).catch(() => {
      if (requestId !== modalRequestId || currentUID !== uid) return;
      ui.getElementById("schoolInsightGrid").innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Unable to load metrics.</div>`;
    });

    // Master access toggle
    const toggle = ui.getElementById("masterAccessToggle");
    toggle.checked = currentData.access !== false;
    updateAccessLabel();
    ui.getElementById("profileSchoolName").value = currentData.schoolName || currentData.name || "";
    ui.getElementById("profileAdminName").value = currentData.adminName || currentData.name || "";
    ui.getElementById("profileAdminEmail").value = currentData.adminEmail || currentData.email || "";
    ui.getElementById("profilePhone").value = currentData.phone || currentData.contactNumber || "";
    ui.getElementById("profileSchoolCode").value = currentData.schoolCode || "";
    ui.getElementById("profileAddress").value = currentData.address || "";
    ui.getElementById("profileSchoolLogo").value = "";
    const subscription = subscriptionState(currentData);
    ui.getElementById("subscriptionPlan").value = subscription.plan;
    ui.getElementById("subscriptionStatus").value = subscription.status === "expired" ? "past_due" : subscription.status;
    ui.getElementById("subscriptionExpiresAt").value = subscription.expiresAt;
    ui.getElementById("paymentAmount").value = "";
    ui.getElementById("paymentDate").value = new Date().toISOString().slice(0, 10);
    ui.getElementById("paymentReference").value = "";
    ui.getElementById("subscriptionSummary").textContent = `${subscription.plan} · ${subscriptionLabel(currentData)}${subscription.blocked ? ". School access is blocked" : ""}`;
    loadBillingHistory(uid);

    // Build feature rows
    const grid = ui.getElementById("featuresGrid");
    const features = currentData.features || {};
    grid.innerHTML = FEATURES.map(f => {
      const enabled = features[f.key] !== false;
      return `
      <div class="feature-row">
        <div class="feature-row-left">
          <div class="feature-icon" style="background:${f.color}">${f.icon}</div>
          <div class="feature-row-info">
            <strong>${f.label}</strong>
            <span>${f.desc}</span>
            <em class="feature-state">${enabled ? "Enabled" : "Disabled"}</em>
          </div>
        </div>
        <label class="mini-toggle" title="Toggle ${f.label}" aria-label="Toggle ${f.label}">
          <input type="checkbox" id="feat-${f.key}" ${enabled ? "checked" : ""} onchange="updateModuleCount()">
          <span class="mini-track"></span>
        </label>
      </div>`;
    }).join("");

    updateModuleCount();

  } catch(e) {
    if (requestId === modalRequestId && currentUID === uid) {
      ui.getElementById("featuresGrid").innerHTML = `<div class="empty-state" style="grid-column:1/-1;">School settings could not be loaded. Please try again.</div>`;
      showToast(e.message, "error");
    }
  } finally {
    if (requestId === modalRequestId && currentUID === uid) {
      modal.setAttribute("aria-busy", "false");
      saveButton.disabled = !currentData;
    }
  }
};

async function loadBillingHistory(uid) {
  const target = ui.getElementById("billingHistory");
  if (!target) return;
  target.innerHTML = `<div class="billing-empty">Loading records...</div>`;
  try {
    const snap = await getDocs(collection(db, "schools", uid, "billingPayments"));
    const rows = snap.docs.map((item) => ({ id: item.id, ...item.data() }))
      .sort((a, b) => String(b.paymentDate || b.createdAt || "").localeCompare(String(a.paymentDate || a.createdAt || ""))).slice(0, 8);
    if (currentUID !== uid) return;
    target.innerHTML = rows.length ? rows.map((payment) => `<div class="billing-item"><div><strong>₹${Number(payment.amount || 0).toLocaleString("en-IN")}</strong><span>${escapeHtml(payment.reference || "Payment recorded")}</span></div><span>${escapeHtml(payment.paymentDate || "")}</span></div>`).join("") : `<div class="billing-empty">No payments recorded for this school yet.</div>`;
  } catch (_) {
    if (currentUID !== uid) return;
    target.innerHTML = `<div class="billing-empty">Payment history could not be loaded.</div>`;
  }
}

// ---- CLOSE MODAL ----
window.closeModal = () => {
  if (schoolId) { location.href = "super-admin-schools.html"; return; }
  modalRequestId += 1;
  const modal = ui.getElementById("featureModal");
  modal.classList.remove("open");
  modal.setAttribute("aria-busy", "false");
  currentUID = null;
  currentData = null;
};

// Close on overlay click
ui.getElementById("featureModal").addEventListener("click", function(e) {
  if (e.target === this) closeModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && ui.getElementById("featureModal").classList.contains("open")) closeModal();
});

ui.getElementById("schoolSearch").addEventListener("input", applySchoolFilters);
ui.getElementById("schoolStatusFilter").addEventListener("change", applySchoolFilters);

// ---- UPDATE ACCESS LABEL ----
window.updateAccessLabel = () => {
  const checked = ui.getElementById("masterAccessToggle").checked;
  ui.getElementById("accessLabel").textContent = checked ? "Enabled" : "Disabled";
  ui.getElementById("accessLabel").style.color = checked ? "#4ade80" : "#f87171";
};

window.updateModuleCount = () => {
  const enabled = FEATURES.filter((feature) => ui.getElementById("feat-" + feature.key)?.checked).length;
  const counter = ui.getElementById("moduleCount");
  if (counter) counter.textContent = `${enabled} of ${FEATURES.length} enabled`;
  FEATURES.forEach((feature) => {
    const input = ui.getElementById("feat-" + feature.key);
    const state = input?.closest(".feature-row")?.querySelector(".feature-state");
    if (state) state.textContent = input.checked ? "Enabled" : "Disabled";
  });
};

window.setAllModules = (enabled) => {
  FEATURES.forEach((feature) => {
    const input = ui.getElementById("feat-" + feature.key);
    if (input) input.checked = enabled;
  });
  updateModuleCount();
};

// ---- SAVE FEATURES ----
window.saveFeatures = async () => {
  if (!isAuthorizedSuperAdmin(auth.currentUser)) return showToast("Unauthorized access.", "error");
  if (!currentUID) return;
  const saveBtn = ui.querySelector(".btn-save");
  saveBtn.textContent = "Saving...";
  saveBtn.disabled = true;

  try {
    const newAccess = ui.getElementById("masterAccessToggle").checked;
    const newFeatures = {};
    FEATURES.forEach(f => {
      newFeatures[f.key] = ui.getElementById("feat-" + f.key).checked;
    });
    const subscription = {
      plan: ui.getElementById("subscriptionPlan").value,
      status: ui.getElementById("subscriptionStatus").value,
      expiresAt: ui.getElementById("subscriptionExpiresAt").value
    };
    if (!subscription.expiresAt) throw new Error("Set a licence expiry date before saving.");
    const paymentAmount = Number(ui.getElementById("paymentAmount").value || 0);
    const paymentDate = ui.getElementById("paymentDate").value;
    const paymentReference = ui.getElementById("paymentReference").value.trim();
    if (paymentAmount > 0 && !paymentDate) throw new Error("Set a payment date for the recorded payment.");
    const schoolDetails = {
      schoolName: ui.getElementById("profileSchoolName").value.trim(),
      name: ui.getElementById("profileSchoolName").value.trim(),
      adminName: ui.getElementById("profileAdminName").value.trim(),
      phone: ui.getElementById("profilePhone").value.trim(),
      contactNumber: ui.getElementById("profilePhone").value.trim(),
      schoolCode: ui.getElementById("profileSchoolCode").value.trim(),
      address: ui.getElementById("profileAddress").value.trim()
    };
    if (!schoolDetails.schoolName || !schoolDetails.adminName) throw new Error("School name and administrator name are required.");
    const replacementLogo = ui.getElementById("profileSchoolLogo").files?.[0] || null;
    if (replacementLogo) {
      const logoUpload = await uploadSchoolLogo(replacementLogo, schoolDetails.schoolName);
      Object.assign(schoolDetails, logoUpload, { schoolLogoUrl: logoUpload.logoUrl });
    }

    await updateDoc(doc(db, "users", currentUID), {
      access: newAccess,
      features: newFeatures,
      subscription,
      ...schoolDetails,
      name: schoolDetails.adminName
    });
    await setDoc(doc(db, "schools", currentUID), {
      access: newAccess,
      features: newFeatures,
      subscription,
      ...schoolDetails,
      updatedAt: new Date(),
      updatedBy: auth.currentUser?.email || SUPER_ADMIN_EMAIL
    }, { merge: true });
    if (replacementLogo) {
      await setDoc(doc(db, "schools", currentUID, "config", "branding"), {
        schoolName: schoolDetails.schoolName,
        logoUrl: schoolDetails.logoUrl,
        schoolLogoUrl: schoolDetails.schoolLogoUrl,
        logoPublicId: schoolDetails.logoPublicId,
        updatedAt: new Date(),
        updatedBy: auth.currentUser?.email || SUPER_ADMIN_EMAIL
      }, { merge: true });
    }
    if (paymentAmount > 0) {
      const paymentRef = doc(collection(db, "schools", currentUID, "billingPayments"));
      await setDoc(paymentRef, { amount: paymentAmount, paymentDate, reference: paymentReference, plan: subscription.plan, recordedAt: new Date(), recordedBy: auth.currentUser?.email || SUPER_ADMIN_EMAIL });
    }

    showToast("Settings saved successfully");
    closeModal();
    loadSchools();
  } catch(e) {
    showToast(e.message, "error");
  } finally {
    saveBtn.textContent = "Save Changes";
    saveBtn.disabled = false;
  }
};

// ---- DELETE SCHOOL ----
window.deleteSchool = async (uid, name) => {
  if (!isAuthorizedSuperAdmin(auth.currentUser)) return showToast("Unauthorized access.", "error");
  if (!confirm(`Delete the admin login for "${name}"?\n\nThe login and its email will be permanently removed. School records will be retained and access blocked.`)) return;
  try {
    const token = await auth.currentUser.getIdToken(true);
    const response = await fetch(CREATE_SCHOOL_ADMIN_URL, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: "deleteSchoolLogin", uid }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Unable to delete school login.");
    showToast(`Login for "${name}" deleted`);
    loadSchools();
  } catch(e) { showToast(e.message, "error"); }
};

// ---- INIT ----
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    redirectUnauthorized();
    return;
  }
  if (!isAuthorizedSuperAdmin(user)) {
    await signOut(auth).catch(() => {});
    redirectUnauthorized();
    return;
  }
  try {
    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      name: "Ansh Bajpai",
      email: SUPER_ADMIN_EMAIL,
      role: "superAdmin",
      superAdmin: true,
      access: true,
      updatedAt: new Date()
    }, { merge: true });
  } catch (profileError) {
    console.warn("Super admin profile bootstrap failed:", profileError);
  }
  ui.getElementById("signupExpiry").value = defaultExpiryDate();
  document.getElementById("saIdentity").textContent = "Super administrator";
  await Promise.all([loadSchools(), loadSignupRequests()]);
  if (schoolId) await openModal(schoolId);
  const requested = new URLSearchParams(location.search).get("request");
  if (view === "create" && requested) {
    const button = [...ui.getElementById("signupRequestList").querySelectorAll('[data-request-action="prepare"]')].find(el => el.dataset.requestId === requested);
    if (button && !button.disabled) button.click();
    else showToast("This request is unavailable or is awaiting email verification.", "error");
  }
  if (!requestRefreshTimer) {
    requestRefreshTimer = window.setInterval(() => {
      if (!document.hidden && isAuthorizedSuperAdmin(auth.currentUser)) loadSignupRequests();
    }, 30000);
    window.addEventListener("focus", () => {
      if (isAuthorizedSuperAdmin(auth.currentUser)) loadSignupRequests();
    });
  }
});
