import { ERP_URL, REQUEST_API_URL } from "./config.js";

document.querySelectorAll(".erp-link").forEach((link) => {
  link.href = ERP_URL;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
});
document.getElementById("year").textContent = new Date().getFullYear();
const form = document.getElementById("requestForm");
const status = document.getElementById("formStatus");
const expiry = form.elements.requestedExpiry;
document.querySelectorAll("[data-plan]").forEach((link) => {
  link.addEventListener("click", () => {
    form.elements.requestedPlan.value = link.dataset.plan;
  });
});
const today = new Date();
today.setDate(today.getDate() + 1);
expiry.min = today.toISOString().slice(0, 10);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  status.className = "form-status";
  status.textContent = "";
  if (!form.reportValidity()) return;
  const button = form.querySelector("button[type=submit]");
  const data = Object.fromEntries(new FormData(form));
  if (data.password !== data.confirmPassword) {
    status.className = "form-status error";
    status.textContent = "Passwords do not match.";
    form.elements.confirmPassword.focus();
    return;
  }
  delete data.confirmPassword;
  button.disabled = true;
  button.textContent = "Sending request…";
  try {
    const response = await fetch(REQUEST_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "submit", ...data }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) throw new Error(result.error || "Unable to send your request. Please try again.");
    form.reset();
    status.className = "form-status success";
    const reference = result.requestId ? ` Reference: ${String(result.requestId).slice(0, 8).toUpperCase()}.` : "";
    status.textContent = `Request received.${reference} Check your email and verify it. After super admin approval, sign in with the password you chose.`;
  } catch (error) {
    status.className = "form-status error";
    status.textContent = error.message || "Unable to send your request. Please try again.";
  } finally {
    button.disabled = false;
    button.innerHTML = 'Send request <span aria-hidden="true">↗</span>';
  }
});
