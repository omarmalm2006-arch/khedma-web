
(() => {
  "use strict";
  const STORAGE_KEY = "khedma_requests_frontend_preview_v2";
  const $ = (id) => document.getElementById(id);

  function loadFooter() {
    fetch("./footer.html")
      .then((response) => {
        if (!response.ok) throw new Error("تعذر تحميل الفوتر.");
        return response.text();
      })
      .then((markup) => {
        const footer = document.getElementById("footer");
        if (!footer) return;

        footer.innerHTML = markup;

        footer.querySelectorAll(".footer-links a").forEach((link) => {
          if (link.getAttribute("href") === "index.html")
            link.href = "../customer/index.html";
          if (link.getAttribute("href") === "search.html")
            link.href = "../customer/search.html";
        });

        const logo = footer.querySelector(".footer-about img");
        if (logo) logo.src = "../assets/icon/logo.svg";
      })
      .catch((error) => console.error("Footer error:", error));
  }

  const list = $("requests-list");
  const filtersBox = $("request-filters");
  let user = null;
  let role = null;
  let currentFilter = "all";

  const demoRequests = [
    {
      id: "demo-1",
      customer_id: "demo-customer",
      worker_user_id: "demo-worker",
      customer_name: "سارة أحمد",
      worker_name: "أحمد محمود",
      worker_job: "سبّاك",
      service: "صيانة سباكة",
      location: "مدينة نصر",
      date: "اليوم، ٤:٠٠ م",
      details: "إصلاح تسريب في المطبخ",
      status: "pending",
    },
    {
      id: "demo-2",
      customer_id: "demo-customer",
      worker_user_id: "demo-worker",
      customer_name: "محمود حسن",
      worker_name: "محمد علي",
      worker_job: "كهربائي",
      service: "كهرباء منزلية",
      location: "المعادي",
      date: "غدًا، ١١:٠٠ ص",
      details: "فحص لوحة الكهرباء وتركيب مفتاح جديد",
      status: "accepted",
      worker_phone: "01000000000",
      customer_phone: "01000000000",
    },
    {
      id: "demo-3",
      customer_id: "demo-customer",
      worker_user_id: "demo-worker",
      customer_name: "سارة أحمد",
      worker_name: "أحمد محمود",
      worker_job: "سبّاك",
      service: "تركيب خلاط",
      location: "مدينة نصر",
      date: "٢ ديسمبر، ٢:٠٠ م",
      details: "تغيير خلاط حوض المطبخ",
      status: "rejected",
    },
  ];

  function readRequests() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (Array.isArray(saved)) return saved;
    } catch (error) {
      console.warn("تعذر قراءة معاينة الطلبات.", error);
    }
    return demoRequests.map((item) => ({ ...item }));
  }

  function writeRequests(items) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }

  function safe(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  }

  function roleLabel() {
    return role === "worker" ? "طلبات الخدمة" : "طلباتي";
  }

  function setAlert(message, error = false) {
    const box = $("requests-alert");
    box.textContent = message;
    box.classList.toggle("error", error);
    box.hidden = false;
  }

  function statusLabel(status) {
    return (
      {
        pending: "قيد الانتظار",
        accepted: "مقبول",
        rejected: "مرفوض",
        completed: "مكتمل",
      }[status] || "قيد الانتظار"
    );
  }

  function counts(items) {
    return {
      all: items.length,
      pending: items.filter((x) => x.status === "pending").length,
      accepted: items.filter((x) => x.status === "accepted").length,
      rejected: items.filter((x) => x.status === "rejected").length,
      completed: items.filter((x) => x.status === "completed").length,
    };
  }

  function renderFilters(items) {
    const totals = counts(items);
    const options =
      role === "worker"
        ? [
            ["all", "كل الطلبات", totals.all],
            ["pending", "طلبات جديدة", totals.pending],
            ["accepted", "مقبولة", totals.accepted],
            ["completed", "مكتملة", totals.completed],
            ["rejected", "مرفوضة", totals.rejected],
          ]
        : [
            ["all", "كل الطلبات", totals.all],
            ["pending", "قيد الانتظار", totals.pending],
            ["accepted", "مقبولة", totals.accepted],
            ["completed", "مكتملة", totals.completed],
            ["rejected", "مرفوضة", totals.rejected],
          ];

    filtersBox.replaceChildren();

    options.forEach(([value, label, count]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `request-filter${currentFilter === value ? " active" : ""}`;
      button.innerHTML = `${safe(label)} <span>${count}</span>`;

      button.addEventListener("click", () => {
        currentFilter = value;
        render();
      });

      filtersBox.appendChild(button);
    });
  }

  function customerCard(item) {
    const accepted = item.status === "accepted";
    const completed = item.status === "completed";

    const contact =
      accepted || completed
        ? `<div class="request-contact"><span class="request-phone"><i class="fa-solid fa-phone"></i>${safe(item.worker_phone || "010 0000 0000")}</span><a class="call-link" href="tel:${safe((item.worker_phone || "01000000000").replace(/[^+\d]/g, ""))}"><i class="fa-solid fa-phone"></i> اتصال</a></div>`
        : "";

    let note;

    if (completed) {
      note =
        '<div class="request-note accepted-note"><i class="fa-solid fa-circle-check"></i> تم إنجاز الخدمة بنجاح.</div>';
    } else if (accepted) {
      note =
        '<div class="request-note accepted-note"><i class="fa-solid fa-circle-check"></i> العامل وافق على طلبك، تقدر تتواصل معاه دلوقتي.</div>';
    } else if (item.status === "rejected") {
      note =
        '<div class="request-note"><i class="fa-regular fa-circle-xmark"></i> العامل اعتذر عن الطلب. تقدر تختار عاملًا آخر.</div>';
    } else {
      note =
        '<div class="request-note"><i class="fa-regular fa-clock"></i> مستنيين رد العامل. رقم التواصل هيظهر بعد الموافقة.</div>';
    }

    return `<article class="request-card"><div class="request-card-top"><div class="request-service-title"><span class="service-icon"><i class="fa-solid fa-screwdriver-wrench"></i></span><div><h2>${safe(item.service)}</h2><p>طلب خدمة</p></div></div><span class="status-badge ${safe(item.status)}">${statusLabel(item.status)}</span></div><div class="request-person"><span class="person-avatar">${safe((item.worker_name || "ع").trim().charAt(0))}</span><div class="person-copy"><strong>${safe(item.worker_name || "العامل")}</strong><span>${safe(item.worker_job || "مقدم خدمة")}</span></div></div><div class="request-meta"><div><i class="fa-solid fa-location-dot"></i><span>${safe(item.location || "المكان غير محدد")}</span></div><div><i class="fa-regular fa-calendar"></i><span>${safe(item.date || "الموعد غير محدد")}</span></div></div><div class="request-description"><strong>تفاصيل طلبك</strong>${safe(item.details || "لا توجد تفاصيل إضافية.")}</div>${note}${contact}</article>`;
  }

  function workerCard(item) {
    const pending = item.status === "pending";
    const accepted = item.status === "accepted";
    const completed = item.status === "completed";

    const contact =
      accepted || completed
        ? `<div class="request-contact"><span class="request-phone"><i class="fa-solid fa-phone"></i>${safe(item.customer_phone || "010 0000 0000")}</span><a class="call-link" href="tel:${safe((item.customer_phone || "01000000000").replace(/[^+\d]/g, ""))}"><i class="fa-solid fa-phone"></i> اتصال</a></div>`
        : "";

    const actions = pending
      ? `<div class="request-actions"><button type="button" class="request-action reject" data-request-action="rejected" data-id="${safe(item.id)}"><i class="fa-solid fa-xmark"></i> رفض الطلب</button><button type="button" class="request-action accept" data-request-action="accepted" data-id="${safe(item.id)}"><i class="fa-solid fa-check"></i> قبول الطلب</button></div>`
      : "";

    let note = "";

    if (completed) {
      note =
        '<div class="request-note accepted-note"><i class="fa-solid fa-circle-check"></i> تم تسجيل الخدمة كمكتملة.</div>';
    } else if (accepted) {
      note =
        '<div class="request-note accepted-note"><i class="fa-solid fa-circle-check"></i> تم قبول الطلب، بيانات التواصل متاحة الآن.</div>';
    }

    const statusLine =
      !pending && !accepted && !completed
        ? `<div class="request-status-copy"><i class="fa-regular fa-circle-xmark"></i> تم رفض الطلب — رقم العميل غير متاح.</div>`
        : "";

    return `<article class="request-card"><div class="request-card-top"><div class="request-service-title"><span class="service-icon"><i class="fa-solid fa-screwdriver-wrench"></i></span><div><h2>${safe(item.service)}</h2><p>طلب جديد من عميل</p></div></div><span class="status-badge ${safe(item.status)}">${pending ? "طلب جديد" : statusLabel(item.status)}</span></div><div class="request-person"><span class="person-avatar">${safe((item.customer_name || "ع").trim().charAt(0))}</span><div class="person-copy"><strong>${safe(item.customer_name || "العميل")}</strong><span>العميل صاحب الطلب</span></div></div><div class="request-meta"><div><i class="fa-solid fa-location-dot"></i><span>${safe(item.location || "المكان غير محدد")}</span></div><div><i class="fa-regular fa-calendar"></i><span>${safe(item.date || "الموعد غير محدد")}</span></div></div><div class="request-description"><strong>تفاصيل الطلب</strong>${safe(item.details || "لا توجد تفاصيل إضافية.")}</div>${note}${contact}${statusLine}${actions}</article>`;
  }

  function render() {
    const all = readRequests();

    const visible = all.filter((item) =>
      role === "worker"
        ? String(item.worker_user_id) === String(user?.user_id)
        : String(item.customer_id) === String(user?.user_id),
    );

    $("page-title").textContent = roleLabel();

    $("page-subtitle").textContent =
      role === "worker"
        ? "راجع الطلبات الجديدة وحدد الطلبات اللي هتقبلها."
        : "تابع حالة طلبات الخدمات اللي بعتها للعمال.";

    renderFilters(visible);

    const filtered =
      currentFilter === "all"
        ? visible
        : visible.filter((item) => item.status === currentFilter);

    if (!filtered.length) {
      list.innerHTML = `<div class="requests-empty"><i class="fa-regular fa-clipboard"></i><h2>${role === "worker" ? "مفيش طلبات هنا لسه" : "لسه مبعتش أي طلب خدمة"}</h2><p>${role === "worker" ? "لما عميل يطلب خدمتك، الطلب هيظهر هنا." : "ابدأ بالبحث عن العامل المناسب واطلب الخدمة."}</p></div>`;
      return;
    }

    list.innerHTML = filtered
      .map((item) =>
        role === "worker" ? workerCard(item) : customerCard(item),
      )
      .join("");

    list
      .querySelectorAll("[data-request-action]")
      .forEach((button) =>
        button.addEventListener("click", () =>
          updateStatus(button.dataset.id, button.dataset.requestAction, button),
        ),
      );
  }

  function updateStatus(id, status, button) {
    const all = readRequests();
    const request = all.find((item) => String(item.id) === String(id));

    if (!request) return;

    request.status = status;

    if (status === "accepted")
      request.customer_phone = request.customer_phone || "01000000000";

    writeRequests(all);

    setAlert(
      status === "accepted"
        ? "تم قبول الطلب. رقم العميل يظهر بعد القبول فقط."
        : "تم رفض الطلب، وبيانات التواصل ما زالت مخفية.",
    );

    render();
  }

  async function start() {
    try {
      const response = await fetch("../../backend/auth/check-session.php", {
        credentials: "same-origin",
      });

      const session = await response.json();

      if (!session.logged_in || !session.user_id)
        throw new Error("سجّل دخولك عشان تتابع طلباتك.");

      if (!["customer", "worker"].includes(session.user_role))
        throw new Error("الطلبات متاحة لحساب العميل أو مقدم الخدمة.");

      user = session;
      role = session.user_role;
      render();
    } catch (error) {
      list.innerHTML = `<div class="requests-empty"><i class="fa-solid fa-lock"></i><h2>سجّل دخولك أولًا</h2><p>${safe(error.message)}</p><a href="../pages/login.html">تسجيل الدخول</a></div>`;
      filtersBox.hidden = true;
    }
  }

  loadFooter();
  start();
})();
