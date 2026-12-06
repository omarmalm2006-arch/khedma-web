
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const list = $("requests-list");
  const filtersBox = $("request-filters");
  let currentFilter = "all";
  let requests = [];

  const safe = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[c]);

  const statusLabels = {
    pending: "قيد الانتظار",
    accepted: "مقبول",
    rejected: "مرفوض",
    cancelled: "ملغي",
    completed: "مكتمل"
  };

  function alertMessage(message, isError = false) {
    const box = $("requests-alert");
    box.textContent = message;
    box.classList.toggle("error", isError);
    box.hidden = false;
  }

  async function getCsrfToken() {
    const response = await fetch("../../backend/auth/csrf-token.php", {
      credentials: "same-origin"
    });

    const data = await response.json();

    if (!response.ok || !data.success || !data.csrf_token) {
      throw new Error(
        "تعذر التحقق الأمني. حدّث الصفحة وحاول مرة أخرى."
      );
    }

    return data.csrf_token;
  }

  function requestDate(value) {
    if (!value) return "—";

    const date = new Date(value.replace(" ", "T"));

    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleString("ar-EG");
  }

  function counts(items) {
    return Object.fromEntries(
      ["all", "pending", "accepted", "rejected", "completed", "cancelled"].map(
        (key) => [
          key,
          key === "all"
            ? items.length
            : items.filter((item) => item.status === key).length
        ]
      )
    );
  }

  function renderFilters() {
    const total = counts(requests);

    const options = [
      ["all", "كل الطلبات"],
      ["pending", "قيد الانتظار"],
      ["accepted", "مقبولة"],
      ["completed", "مكتملة"],
      ["rejected", "مرفوضة"],
      ["cancelled", "ملغاة"]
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
    if (!phone) {
      return '<p class="request-note"><i class="fa-regular fa-clock"></i> بيانات التواصل هتظهر بعد قبول الطلب.</p>';
    }

    const digits = String(phone).replace(/[^+\d]/g, "");

    return `<div class="request-contact">
      <span class="request-phone">
        <i class="fa-solid fa-phone"></i>${safe(phone)}
      </span>
      <a class="call-link" href="tel:${safe(digits)}">
        <i class="fa-solid fa-phone"></i> اتصال
      </a>
    </div>`;
  }

  function customerCard(item) {
    const accepted = ["accepted", "completed"].includes(item.status);

    const note =
      item.status === "completed"
        ? '<p class="request-note accepted-note"><i class="fa-solid fa-circle-check"></i> تم إنجاز الخدمة.</p>'
        : item.status === "accepted"
          ? '<p class="request-note accepted-note"><i class="fa-solid fa-circle-check"></i> العامل وافق على طلبك، تقدر تتواصل معاه.</p>'
          : item.status === "rejected"
            ? '<p class="request-note"><i class="fa-regular fa-circle-xmark"></i> العامل اعتذر عن الطلب.</p>'
            : '<p class="request-note"><i class="fa-regular fa-clock"></i> مستنيين رد العامل.</p>';

    return `<article class="request-card">
      <div class="request-card-top">
        <div class="request-service-title">
          <span class="service-icon">
            <i class="fa-solid fa-screwdriver-wrench"></i>
          </span>
          <div>
            <h2>${safe(item.service_name || "طلب خدمة")}</h2>
            <p>طلب خدمة</p>
          </div>
        </div>
        <span class="status-badge ${safe(item.status)}">
          ${statusLabels[item.status] || "غير معروف"}
        </span>
      </div>

      <div class="request-person">
        <span class="person-avatar">
          ${safe((item.worker_name || "ع").trim().charAt(0))}
        </span>
        <div class="person-copy">
          <strong>${safe(item.worker_name || "العامل")}</strong>
          <span>${safe(item.worker_profession || "مقدم خدمة")}</span>
        </div>
      </div>

      <div class="request-meta">
        <div>
          <i class="fa-solid fa-location-dot"></i>
          <span>${safe(item.service_location || "المكان غير محدد")}</span>
        </div>
        <div>
          <i class="fa-regular fa-calendar"></i>
          <span>${safe(requestDate(item.created_at))}</span>
        </div>
      </div>

      <div class="request-description">
        <strong>تفاصيل الطلب</strong>
        ${safe(item.description || "لا توجد تفاصيل إضافية.")}
      </div>

      ${note}
      ${accepted ? contactMarkup(item.worker_phone) : ""}
    </article>`;
  }

  function workerCard(item) {
    const pending = item.status === "pending";
    const accepted = item.status === "accepted";

    const note =
      item.status === "completed"
        ? '<p class="request-note accepted-note"><i class="fa-solid fa-circle-check"></i> تم تسجيل الخدمة كمكتملة.</p>'
        : accepted
          ? '<p class="request-note accepted-note"><i class="fa-solid fa-circle-check"></i> تم قبول الطلب وبيانات التواصل متاحة.</p>'
          : item.status === "rejected"
            ? '<p class="request-note"><i class="fa-regular fa-circle-xmark"></i> تم رفض الطلب.</p>'
            : "";

    const actions = pending
      ? `<div class="request-actions">
          <button type="button" class="request-action reject" data-status="rejected" data-id="${Number(item.id)}">رفض الطلب</button>
          <button type="button" class="request-action accept" data-status="accepted" data-id="${Number(item.id)}">قبول الطلب</button>
        </div>`
      : accepted
        ? `<div class="request-actions">
            <button type="button" class="request-action accept" data-status="completed" data-id="${Number(item.id)}">تحديد كمكتمل</button>
          </div>`
        : "";

    return `<article class="request-card">
      <div class="request-card-top">
        <div class="request-service-title">
          <span class="service-icon">
            <i class="fa-solid fa-screwdriver-wrench"></i>
          </span>
          <div>
            <h2>${safe(item.service_name || "طلب خدمة")}</h2>
            <p>طلب من عميل</p>
          </div>
        </div>
        <span class="status-badge ${safe(item.status)}">
          ${statusLabels[item.status] || "غير معروف"}
        </span>
      </div>

      <div class="request-person">
        <span class="person-avatar">
          ${safe((item.customer_name || "ع").trim().charAt(0))}
        </span>
        <div class="person-copy">
          <strong>${safe(item.customer_name || "العميل")}</strong>
          <span>العميل صاحب الطلب</span>
        </div>
      </div>

      <div class="request-meta">
        <div>
          <i class="fa-solid fa-location-dot"></i>
          <span>${safe(item.service_location || "المكان غير محدد")}</span>
        </div>
        <div>
          <i class="fa-regular fa-calendar"></i>
          <span>${safe(requestDate(item.created_at))}</span>
        </div>
      </div>

      <div class="request-description">
        <strong>تفاصيل الطلب</strong>
        ${safe(item.description || "لا توجد تفاصيل إضافية.")}
      </div>

      ${note}
      ${accepted || item.status === "completed" ? contactMarkup(item.customer_phone) : ""}
      ${actions}
    </article>`;
  }

  function render() {
    $("page-title").textContent = "طلباتي";
    $("page-subtitle").textContent =
      "تابع حالة طلبات الخدمات التي أرسلتها.";

    renderFilters();

    const visible =
      currentFilter === "all"
        ? requests
        : requests.filter((item) => item.status === currentFilter);

    if (!visible.length) {
      list.innerHTML = `
        <div class="requests-empty">
          <i class="fa-regular fa-clipboard"></i>
          <h2>لسه مبعتش أي طلب خدمة</h2>
          <p>ابدأ بالبحث عن العامل المناسب واطلب الخدمة.</p>
        </div>`;
      return;
    }

    list.innerHTML = visible.map(customerCard).join("");

    list.querySelectorAll("[data-status]").forEach((button) => {
      button.addEventListener("click", () => updateStatus(button));
    });
  }

  async function loadRequests() {
    const response = await fetch("../../backend/requests/list.php", {
      credentials: "same-origin"
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "تعذر تحميل الطلبات.");
    }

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
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          request_id: requestId,
          status,
          csrf_token: csrfToken
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "تعذر تحديث حالة الطلب.");
      }

      alertMessage("تم تحديث حالة الطلب بنجاح.");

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
        throw new Error("سجّل دخولك عشان تتابع طلباتك.");
      }

      if (session.user_role !== "customer") {
        throw new Error("الصفحة دي مخصصة لحساب العميل فقط.");
      }

      await loadRequests();
    } catch (error) {
      list.innerHTML = `
        <div class="requests-empty">
          <i class="fa-solid fa-lock"></i>
          <h2>تعذر تحميل الطلبات</h2>
          <p>${safe(error.message)}</p>
          <a href="./login.html">تسجيل الدخول</a>
        </div>`;

      filtersBox.hidden = true;
    }
  }

  start();
})();
