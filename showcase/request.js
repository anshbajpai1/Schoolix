import { REQUEST_API_URL } from "./config.js";

const form = document.getElementById("requestForm");
if (form) {
  const status = document.getElementById("formStatus");
  const expiry = form.elements.requestedExpiry;
  const requestedPlan = new URLSearchParams(window.location.search).get("plan");
  if (["Starter", "Growth", "Enterprise"].includes(requestedPlan)) {
    form.elements.requestedPlan.value = requestedPlan;
  }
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
      status.className = result.emailSent === false ? "form-status error" : "form-status success";
      const reference = result.requestId ? ` Reference: ${String(result.requestId).slice(0, 8).toUpperCase()}.` : "";
      status.textContent = result.emailSent === false
        ? `Request saved.${reference} The verification email could not be sent. Contact schoolixteam@gmail.com to request another verification email.`
        : `Request received.${reference} Check your email and verify it. After super admin approval, sign in with the password you chose.`;
    } catch (error) {
      status.className = "form-status error";
      status.textContent = error.message || "Unable to send your request. Please try again.";
    } finally {
      button.disabled = false;
      button.innerHTML = 'Send access request <span aria-hidden="true">↗</span>';
    }
  });
}
