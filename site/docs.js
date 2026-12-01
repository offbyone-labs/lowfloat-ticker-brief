// Docs page: shared brand bits from config.js (no app logic).
(function () {
  const C = window.COIN || {};
  document.querySelectorAll("[data-logo]").forEach((n) => (n.innerHTML = window.Scoop.logo()));
  document.querySelectorAll("[data-ticker]").forEach((n) => (n.textContent = "$" + (C.ticker || "TBRIEF")));
  document.querySelectorAll("[data-labs]").forEach((n) => (n.textContent = C.labsName || "Lowfloat Labs"));
  document.querySelectorAll("[data-api]").forEach((n) => (n.textContent = C.apiBase || location.origin));
  document.querySelectorAll("[data-link]").forEach((a) => {
    try {
      const u = new URL(C[a.dataset.link]);
      if (u.protocol === "https:") { a.href = u.href; a.target = "_blank"; a.rel = "noopener"; a.hidden = false; }
    } catch {}
  });
})();
