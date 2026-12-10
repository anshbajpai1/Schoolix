import { ERP_URL } from "./config.js";

document.querySelectorAll(".erp-link").forEach((link) => {
  link.href = ERP_URL;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
});
document.getElementById("year").textContent = new Date().getFullYear();
