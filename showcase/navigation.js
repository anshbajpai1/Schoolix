const header = document.querySelector(".site-header");
const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".main-nav");

if (header && toggle && nav) {
  const setOpen = (open) => {
    header.classList.toggle("menu-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  };

  toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("click", (event) => {
    if (!header.contains(event.target)) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
      setOpen(false);
      toggle.focus();
    }
  });
  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });
  window.addEventListener("resize", () => {
    if (window.matchMedia("(min-width: 981px)").matches) setOpen(false);
  });

  const syncCurrentLink = () => {
    const currentPath = window.location.pathname.replace(/\/$/, "") || "/";
    const isHome = currentPath === "/" || currentPath.endsWith("/index.html");
    nav.querySelectorAll("a").forEach((link) => {
      link.removeAttribute("aria-current");
      const url = new URL(link.href, window.location.href);
      const linkPath = url.pathname.replace(/\/$/, "") || "/";
      if (url.origin !== window.location.origin || linkPath !== currentPath) return;
      if (url.hash && window.location.hash && url.hash === window.location.hash) {
        link.setAttribute("aria-current", "location");
      } else if ((!url.hash || (isHome && !window.location.hash && url.hash === "#top")) && !window.location.hash) {
        link.setAttribute("aria-current", "page");
      }
    });
  };
  syncCurrentLink();
  window.addEventListener("hashchange", syncCurrentLink);
}
