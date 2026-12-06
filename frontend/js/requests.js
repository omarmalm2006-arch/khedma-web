
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);

  const list = $("requests-list");
  const filtersBox = $("request-filters");
  let currentFilter = "all";
  let requests = [];

  const safe = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);

  const statusLabels = {
    pending: "Ù‚ÙŠØ¯ Ø§Ù„Ø§Ù†ØªØ¸Ø§Ø±",
    accepted: "Ù…Ù‚Ø¨ÙˆÙ„",
    rejected: "Ù…Ø±ÙÙˆØ¶",
    cancelled: "Ù…Ù„ØºÙŠ",
    completed: "Ù…ÙƒØªÙ…Ù„"
  };

  function alertMessage(message, isError = false) {
    const box = $("requests-alert");
    box.textContent = message;
    box.classList.toggle("error", isError);
    box.hidden = false;
  }

  async function getCsrfToken() {
    const response = await fetch("../../backend/auth/csrf-token.php", { credentials: "same-origin" });
    const data = await response.json();
    if (!response.ok || !data.success || !data.csrf_token) {
      throw new Error("ØªØ¹Ø°Ø± Ø§Ù„ØªØ­Ù‚Ù‚ Ø§Ù„Ø£Ù…Ù†ÙŠ. Ø­Ø¯Ù‘Ø« Ø§Ù„ØµÙØ­Ø© ÙˆØ­Ø§ÙˆÙ„ Ù…Ø±Ø© Ø£Ø®Ø±Ù‰.");
    }
    return data.csrf_token;
  }

  function requestDate(value) {
    if (!value) return "â€”";
    const date = new Date(value.replace(" ", "T"));
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString("ar-EG");
  }

  function counts(items) {
    return Object.fromEntries(["all", "pending", "accepted", "rejected", "completed", "cancelled"].map((key) => [
      key, key === "all" ? items.length : items.filter((item) => item.status === key).length
    ]));
  }

  function renderFilters() {
    const total = counts(requests);
    const options = [
      ["all", "ÙƒÙ„ Ø§Ù„Ø·Ù„Ø¨Ø§Øª"], ["pending", "Ù‚ÙŠØ¯ Ø§Ù„Ø§Ù†ØªØ¸Ø§Ø±"],
      ["accepted", "Ù…Ù‚Ø¨ÙˆÙ„Ø©"], ["completed", "Ù…ÙƒØªÙ…Ù„Ø©"], ["rejected", "Ù…Ø±ÙÙˆØ¶Ø©"], ["cancelled", "Ù…Ù„ØºØ§Ø©"]
    ];
    filtersBox.replaceChildren();
    options.forEach(([value, label]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `request-filter${currentFilter === value ? " active" : ""}`;
      button.innerHTML = `${safe(label)} <span>${total[value]}</span>`;
      button.addEventListener("click", () => {
        currentFilter = value;
        render();
      });
      filtersBox.appendChild(button);
    });
  }

  function contactMarkup(phone) {
    if (!phone) return '<p class="request-note"><i class="fa-regular fa-clock"></i> Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„ØªÙˆØ§ØµÙ„ Ù‡ØªØ¸Ù‡Ø± Ø¨Ø¹Ø¯ Ù‚Ø¨ÙˆÙ„ Ø§Ù„Ø·Ù„Ø¨.</p>';
    const digits = String(phone).replace(/[^+\d]/g, "");
    return `<div class="request-contact"><span class="request-phone"><i class="fa-solid fa-phone"></i>${safe(phone)}</span><a class="call-link" href="tel:${safe(digits)}"><i class="fa-solid fa-phone"></i> Ø§ØªØµØ§Ù„</a></div>`;
  }

  function customerCard(item) {
    const accepted = ["accepted", "completed"].includes(item.status);
    const note = item.status === "completed"
      ? '<p class="request-note accepted-note"><i class="fa-solid fa-circle-check"></i> ØªÙ… Ø¥Ù†Ø¬Ø§Ø² Ø§Ù„Ø®Ø¯Ù…Ø©.</p>'
      : item.status === "accepted"
        ? '<p class="request-note accepted-note"><i class="fa-solid fa-circle-check"></i> Ø§Ù„Ø¹Ø§Ù…Ù„ ÙˆØ§ÙÙ‚ Ø¹Ù„Ù‰ Ø·Ù„Ø¨ÙƒØŒ ØªÙ‚Ø¯Ø± ØªØªÙˆØ§ØµÙ„ Ù…Ø¹Ø§Ù‡.</p>'
        : item.status === "rejected"
          ? '<p class="request-note"><i class="fa-regular fa-circle-xmark"></i> Ø§Ù„Ø¹Ø§Ù…Ù„ Ø§Ø¹ØªØ°Ø± Ø¹Ù† Ø§Ù„Ø·Ù„Ø¨.</p>'
          : '<p class="request-note"><i class="fa-regular fa-clock"></i> Ù…Ø³ØªÙ†ÙŠÙŠÙ† Ø±Ø¯ Ø§Ù„Ø¹Ø§Ù…Ù„.</p>';
    return `<article class="request-card">
      <div class="request-card-top"><div class="request-service-title"><span class="service-icon"><i class="fa-solid fa-screwdriver-wrench"></i></span><div><h2>${safe(item.service_name || "Ø·Ù„Ø¨ Ø®Ø¯Ù…Ø©")}</h2><p>Ø·Ù„Ø¨ Ø®Ø¯Ù…Ø©</p></div></div><span class="status-badge ${safe(item.status)}">${statusLabels[item.status] || "ØºÙŠØ± Ù…Ø¹Ø±ÙˆÙ"}</span></div>
      <div class="request-person"><span class="person-avatar">${safe((item.worker_name || "Ø¹").trim().charAt(0))}</span><div class="person-copy"><strong>${safe(item.worker_name || "Ø§Ù„Ø¹Ø§Ù…Ù„")}</strong><span>${safe(item.worker_profession || "Ù…Ù‚Ø¯Ù… Ø®Ø¯Ù…Ø©")}</span></div></div>
      <div class="request-meta"><div><i class="fa-solid fa-location-dot"></i><span>${safe(item.service_location || "Ø§Ù„Ù…ÙƒØ§Ù† ØºÙŠØ± Ù…Ø­Ø¯Ø¯")}</span></div><div><i class="fa-regular fa-calendar"></i><span>${safe(requestDate(item.created_at))}</span></div></div>
      <div class="request-description"><strong>ØªÙØ§ØµÙŠÙ„ Ø§Ù„Ø·Ù„Ø¨</strong>${safe(item.description || "Ù„Ø§ ØªÙˆØ¬Ø¯ ØªÙØ§ØµÙŠÙ„ Ø¥Ø¶Ø§ÙÙŠØ©.")}</div>
      ${note}${accepted ? contactMarkup(item.worker_phone) : ""}
    </article>`;
  }

  function workerCard(item) {
    const pending = item.status === "pending";
    const accepted = item.status === "accepted";
    const note = item.status === "completed"
      ? '<p class="request-note accepted-note"><i class="fa-solid fa-circle-check"></i> ØªÙ… ØªØ³Ø¬ÙŠÙ„ Ø§Ù„Ø®Ø¯Ù…Ø© ÙƒÙ…ÙƒØªÙ…Ù„Ø©.</p>'
      : accepted
        ? '<p class="request-note accepted-note"><i class="fa-solid fa-circle-check"></i> ØªÙ… Ù‚Ø¨ÙˆÙ„ Ø§Ù„Ø·Ù„Ø¨ ÙˆØ¨ÙŠØ§Ù†Ø§Øª Ø§Ù„ØªÙˆØ§ØµÙ„ Ù…ØªØ§Ø­Ø©.</p>'
        : item.status === "rejected"
          ? '<p class="request-note"><i class="fa-regular fa-circle-xmark"></i> ØªÙ… Ø±ÙØ¶ Ø§Ù„Ø·Ù„Ø¨.</p>'
          : "";
    const actions = pending
      ? `<div class="request-actions"><button type="button" class="request-action reject" data-status="rejected" data-id="${Number(item.id)}">Ø±ÙØ¶ Ø§Ù„Ø·Ù„Ø¨</button><button type="button" class="request-action accept" data-status="accepted" data-id="${Number(item.id)}">Ù‚Ø¨ÙˆÙ„ Ø§Ù„Ø·Ù„Ø¨</button></div>`
      : accepted
        ? `<div class="request-actions"><button type="button" class="request-action accept" data-status="completed" data-id="${Number(item.id)}">ØªØ­Ø¯ÙŠØ¯ ÙƒÙ…ÙƒØªÙ…Ù„</button></div>`
        : "";
    return `<article class="request-card">
      <div class="request-card-top"><div class="request-service-title"><span class="service-icon"><i class="fa-solid fa-screwdriver-wrench"></i></span><div><h2>${safe(item.service_name || "Ø·Ù„Ø¨ Ø®Ø¯Ù…Ø©")}</h2><p>Ø·Ù„Ø¨ Ù…Ù† Ø¹Ù…ÙŠÙ„</p></div></div><span class="status-badge ${safe(item.status)}">${statusLabels[item.status] || "ØºÙŠØ± Ù…Ø¹Ø±ÙˆÙ"}</span></div>
      <div class="request-person"><span class="person-avatar">${safe((item.customer_name || "Ø¹").trim().charAt(0))}</span><div class="person-copy"><strong>${safe(item.customer_name || "Ø§Ù„Ø¹Ù…ÙŠÙ„")}</strong><span>Ø§Ù„Ø¹Ù…ÙŠÙ„ ØµØ§Ø­Ø¨ Ø§Ù„Ø·Ù„Ø¨</span></div></div>
      <div class="request-meta"><div><i class="fa-solid fa-location-dot"></i><span>${safe(item.service_location || "Ø§Ù„Ù…ÙƒØ§Ù† ØºÙŠØ± Ù…Ø­Ø¯Ø¯")}</span></div><div><i class="fa-regular fa-calendar"></i><span>${safe(requestDate(item.created_at))}</span></div></div>
      <div class="request-description"><strong>ØªÙØ§ØµÙŠÙ„ Ø§Ù„Ø·Ù„Ø¨</strong>${safe(item.description || "Ù„Ø§ ØªÙˆØ¬Ø¯ ØªÙØ§ØµÙŠÙ„ Ø¥Ø¶Ø§ÙÙŠØ©.")}</div>
      ${note}${accepted || item.status === "completed" ? contactMarkup(item.customer_phone) : ""}${actions}
    </article>`;
  }

  function render() {
    $("page-title").textContent = "Ø·Ù„Ø¨Ø§ØªÙŠ";
    $("page-subtitle").textContent = "ØªØ§Ø¨Ø¹ Ø­Ø§Ù„Ø© Ø·Ù„Ø¨Ø§Øª Ø§Ù„Ø®Ø¯Ù…Ø§Øª Ø§Ù„ØªÙŠ Ø£Ø±Ø³Ù„ØªÙ‡Ø§.";
    renderFilters();
    const visible = currentFilter === "all" ? requests : requests.filter((item) => item.status === currentFilter);
    if (!visible.length) {
      list.innerHTML = '<div class="requests-empty"><i class="fa-regular fa-clipboard"></i><h2>Ù„Ø³Ù‡ Ù…Ø¨Ø¹ØªØ´ Ø£ÙŠ Ø·Ù„Ø¨ Ø®Ø¯Ù…Ø©</h2><p>Ø§Ø¨Ø¯Ø£ Ø¨Ø§Ù„Ø¨Ø­Ø« Ø¹Ù† Ø§Ù„Ø¹Ø§Ù…Ù„ Ø§Ù„Ù…Ù†Ø§Ø³Ø¨ ÙˆØ§Ø·Ù„Ø¨ Ø§Ù„Ø®Ø¯Ù…Ø©.</p></div>';
      return;
    }
    list.innerHTML = visible.map(customerCard).join("");
    list.querySelectorAll("[data-status]").forEach((button) => {
      button.addEventListener("click", () => updateStatus(button));
    });
  }

  async function loadRequests() {
    const response = await fetch("../../backend/requests/list.php", { credentials: "same-origin" });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "ØªØ¹Ø°Ø± ØªØ­Ù…ÙŠÙ„ Ø§Ù„Ø·Ù„Ø¨Ø§Øª.");
    requests = Array.isArray(data.data) ? data.data : [];
    render();
  }

  async function updateStatus(button) {
    const requestId = Number(button.dataset.id);
    const status = button.dataset.status;
    if (!requestId || !status) return;
    button.disabled = true;
    try {
      const csrfToken = await getCsrfToken();
      const response = await fetch("../../backend/requests/update-status.php", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request_id: requestId, status, csrf_token: csrfToken })
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "ØªØ¹Ø°Ø± ØªØ­Ø¯ÙŠØ« Ø­Ø§Ù„Ø© Ø§Ù„Ø·Ù„Ø¨.");
      alertMessage("ØªÙ… ØªØ­Ø¯ÙŠØ« Ø­Ø§Ù„Ø© Ø§Ù„Ø·Ù„Ø¨ Ø¨Ù†Ø¬Ø§Ø­.");
      await loadRequests();
    } catch (error) {
      alertMessage(error.message, true);
      button.disabled = false;
    }
  }

  async function start() {
    try {
      const response = await fetch("../../backend/auth/check-session.php", {
        credentials: "same-origin",
        cache: "no-store"
      });
      const session = await response.json();
      if (!response.ok || !session.logged_in || !session.user_id) {
        throw new Error("Ø³Ø¬Ù‘Ù„ Ø¯Ø®ÙˆÙ„Ùƒ Ø¹Ø´Ø§Ù† ØªØªØ§Ø¨Ø¹ Ø·Ù„Ø¨Ø§ØªÙƒ.");
      }
      if (session.user_role !== "customer") {
        throw new Error("Ø§Ù„ØµÙØ­Ø© Ø¯ÙŠ Ù…Ø®ØµØµØ© Ù„Ø­Ø³Ø§Ø¨ Ø§Ù„Ø¹Ù…ÙŠÙ„ ÙÙ‚Ø·.");
      }
      await loadRequests();
    } catch (error) {
      list.innerHTML = `<div class="requests-empty"><i class="fa-solid fa-lock"></i><h2>ØªØ¹Ø°Ø± ØªØ­Ù…ÙŠÙ„ Ø§Ù„Ø·Ù„Ø¨Ø§Øª</h2><p>${safe(error.message)}</p><a href="./login.html">ØªØ³Ø¬ÙŠÙ„ Ø§Ù„Ø¯Ø®ÙˆÙ„</a></div>`;
      filtersBox.hidden = true;
    }
  }

  start();
})();
