document.addEventListener("DOMContentLoaded", async function () {
    const urlParams = new URLSearchParams(window.location.search);
    const workerId = urlParams.get("id");

    const API_BASE = "../../../backend/customer/";

    const detailsContainer = document.querySelector(
        ".worker-details-container"
    );

    function resolveProjectAsset(path) {
        if (!path) return "";

        const value = String(path);

        if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(value)) {
            return value;
        }

        const projectPath = value.replace(/^(?:\.\.\/|\.\/)+/, "");

        return new URL(
            projectPath,
            new URL("../../../", document.baseURI)
        ).href;
    }

    function showPageError(message) {
        if (!detailsContainer) return;

        detailsContainer.textContent = "";

        const heading = document.createElement("h2");
        heading.textContent = message;

        detailsContainer.appendChild(heading);
    }

    function setText(id, value) {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = value ?? "";
        }
    }

    function renderStars(rating) {
        const value = Math.max(
            0,
            Math.min(5, Math.round(Number(rating) || 0))
        );

        return "★".repeat(value) + "☆".repeat(5 - value);
    }

    function redirectToLogin() {
        const returnTo =
            `customer/worker-details.html${window.location.search}`;

        window.location.replace(
            `../login.html?redirect=${encodeURIComponent(returnTo)}`
        );
    }

    async function ensureCustomerSession(message) {
        try {
            const sessionResponse = await fetch(
                "../../../backend/auth/check-session.php",
                {
                    credentials: "same-origin",
                    cache: "no-store"
                }
            );

            const sessionData = await sessionResponse.json();

            if (
                !sessionResponse.ok ||
                sessionData.logged_in !== true
            ) {
                redirectToLogin();
                return false;
            }

            if (sessionData.user_role !== "customer") {
                message.textContent =
                    "هذه العملية متاحة لحسابات العملاء فقط.";

                return false;
            }

            return true;

        } catch (error) {
            console.error("Session check error:", error);

            message.textContent =
                "تعذر التحقق من تسجيل الدخول. حاول مرة أخرى.";

            return false;
        }
    }

    if (!workerId || !/^\d+$/.test(workerId) || Number(workerId) <= 0) {
        showPageError("رقم الفني غير صحيح.");
        return;
    }

    function displayReviews(worker) {
        const averageRating = Number(worker.average_rating) || 0;

        const reviews = Array.isArray(worker.reviews)
            ? worker.reviews
            : [];

        const reviewsCount = Number(
            worker.reviews_count ?? reviews.length
        );

        const averageText = reviewsCount > 0
            ? averageRating.toFixed(1)
            : "--";

        const countText = reviewsCount > 0
            ? `${reviewsCount} تقييم`
            : "لا توجد تقييمات بعد";

        setText("worker-rating-average", averageText);
        setText("reviews-rating-average", averageText);
        setText("sidebar-rating-average", averageText);

        setText("worker-rating-count", countText);
        setText("reviews-rating-count", countText);
        setText("sidebar-rating-count", reviewsCount);

        const reviewsList = document.getElementById("reviews-list");

        if (!reviewsList) return;

        reviewsList.textContent = "";

        if (reviews.length === 0) {
            const emptyMessage = document.createElement("div");

            emptyMessage.className = "empty-state";
            emptyMessage.textContent =
                "لا توجد تقييمات لهذا الفني حتى الآن.";

            reviewsList.appendChild(emptyMessage);
            return;
        }

        reviews.forEach(function (review) {
            const reviewCard = document.createElement("div");
            reviewCard.className = "review-item";

            const reviewerName = document.createElement("h3");
            reviewerName.textContent = review.customer_name || "عميل";

            const rating = document.createElement("div");
            rating.className = "rating-stars";
            rating.textContent = renderStars(review.rating);

            const comment = document.createElement("p");
            comment.textContent =
                review.comment || "لم يضف العميل تعليقًا.";

            reviewCard.append(
                reviewerName,
                rating,
                comment
            );

            reviewsList.appendChild(reviewCard);
        });
    }

    function setupContactLinks(phone) {
        const callLink = document.getElementById("worker-call-link");

        const whatsappLink =
            document.getElementById("worker-whatsapp-link");

        const sidebarWhatsappLink =
            document.getElementById("sidebar-whatsapp-link");

        const phoneValue = String(phone || "").trim();

        if (!phoneValue) {
            [callLink, whatsappLink, sidebarWhatsappLink].forEach(link => {
                if (link) {
                    link.hidden = true;
                }
            });

            return;
        }

        const phoneDigits = phoneValue.replace(/[^\d+]/g, "");

        if (callLink) {
            callLink.href = `tel:${phoneDigits}`;
        }

        let whatsappNumber = phoneValue.replace(/\D/g, "");

        if (whatsappNumber.startsWith("0")) {
            whatsappNumber = "20" + whatsappNumber.substring(1);
        }

        const whatsappUrl = `https://wa.me/${whatsappNumber}`;

        if (whatsappLink) {
            whatsappLink.href = whatsappUrl;
        }

        if (sidebarWhatsappLink) {
            sidebarWhatsappLink.href = whatsappUrl;
        }
    }

    function setupRequestForm() {
        const form = document.getElementById("request-service-form");

        if (!form) return;

        form.addEventListener("submit", async function (event) {
            event.preventDefault();

            const message =
                document.getElementById("request-form-message");

            const button =
                document.getElementById("send-service-request");

            const location =
                document.getElementById("request-service-location")
                    .value.trim();

            const description =
                document.getElementById("request-description")
                    .value.trim();

            const serviceName =
                document.getElementById("request-service-name")
                    .value.trim();

            try {
                button.disabled = true;

                message.textContent =
                    "جاري التحقق من تسجيل الدخول...";

                const canSubmit = await ensureCustomerSession(message);

                if (!canSubmit) {
                    return;
                }

                message.textContent = "جاري إرسال الطلب...";

                const csrfResponse = await fetch(
                    "../../../backend/auth/csrf-token.php",
                    {
                        credentials: "same-origin",
                        cache: "no-store"
                    }
                );

                const csrfData = await csrfResponse.json();

                if (
                    !csrfResponse.ok ||
                    !csrfData.success ||
                    !csrfData.csrf_token
                ) {
                    throw new Error(
                        "تعذر التحقق الأمني. حدّث الصفحة وحاول مرة أخرى."
                    );
                }

                const response = await fetch(
                    "../../../backend/requests/create.php",
                    {
                        method: "POST",
                        credentials: "same-origin",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            worker_id: Number(workerId),
                            service_name: serviceName,
                            service_location: location,
                            description,
                            csrf_token: csrfData.csrf_token
                        })
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(
                        data.message || "تعذر إرسال طلب الخدمة."
                    );
                }

                form.reset();

                message.textContent =
                    "تم إرسال طلبك بنجاح. تقدر تتابعه من صفحة طلباتي.";

            } catch (error) {
                console.error("Request Error:", error);
                message.textContent = error.message;

            } finally {
                button.disabled = false;
            }
        });
    }

    function setupTabs() {
        const tabs = document.querySelectorAll(".worker-tab");
        const panels = document.querySelectorAll(".worker-tab-panel");

        tabs.forEach(tab => {
            tab.addEventListener("click", function () {
                const selectedPanel = tab.dataset.tab;

                tabs.forEach(item => {
                    item.classList.remove("active");
                    item.setAttribute("aria-selected", "false");
                });

                panels.forEach(panel => {
                    panel.classList.remove("active");
                    panel.hidden = true;
                });

                tab.classList.add("active");
                tab.setAttribute("aria-selected", "true");

                const panel = document.getElementById(
                    `${selectedPanel}-panel`
                );

                if (panel) {
                    panel.classList.add("active");
                    panel.hidden = false;
                }
            });
        });
    }

    function setupReviewForm() {
        const reviewForm = document.getElementById("add-review-form");

        if (!reviewForm) return;

        reviewForm.addEventListener("submit", async function (event) {
            event.preventDefault();

            const message =
                document.getElementById("review-form-message");

            const submitButton =
                document.getElementById("submit-review-btn");

            const selectedRating = reviewForm.querySelector(
                'input[name="rating"]:checked'
            );

            const commentInput =
                document.getElementById("review-comment");

            const comment = commentInput
                ? commentInput.value.trim()
                : "";

            if (!selectedRating) {
                message.textContent =
                    "من فضلك اختار تقييمك للفني.";

                return;
            }

            try {
                submitButton.disabled = true;

                message.textContent =
                    "جاري التحقق من تسجيل الدخول...";

                const canSubmit = await ensureCustomerSession(message);

                if (!canSubmit) {
                    return;
                }

                message.textContent = "جاري إرسال التقييم...";

                const csrfResponse = await fetch(
                    "../../../backend/auth/csrf-token.php",
                    {
                        credentials: "same-origin",
                        cache: "no-store"
                    }
                );

                const csrfData = await csrfResponse.json();

                if (
                    !csrfResponse.ok ||
                    !csrfData.success ||
                    !csrfData.csrf_token
                ) {
                    throw new Error(
                        "تعذر التحقق الأمني. حدّث الصفحة وحاول مرة أخرى."
                    );
                }

                const response = await fetch(
                    `${API_BASE}add-review.php`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        credentials: "same-origin",
                        body: JSON.stringify({
                            worker_id: workerId,
                            rating: Number(selectedRating.value),
                            comment: comment,
                            csrf_token: csrfData.csrf_token
                        })
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(
                        data.message || "تعذر إرسال التقييم."
                    );
                }

                message.textContent =
                    data.message || "تم إرسال تقييمك بنجاح.";

                reviewForm.reset();

                await loadWorkerDetails();

            } catch (error) {
                console.error("Review Error:", error);
                message.textContent = error.message;

            } finally {
                submitButton.disabled = false;
            }
        });
    }

    async function loadWorkerDetails() {
        const response = await fetch(
            `${API_BASE}worker-details.php?id=${encodeURIComponent(workerId)}`,
            {
                credentials: "same-origin"
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.message || "تعذر تحميل بيانات الفني."
            );
        }

        const worker = data.worker;

        document.title =
            `خدمة | تفاصيل الفني ${worker.full_name || ""}`;

        setText("worker-name", worker.full_name);
        setText("breadcrumb-name", worker.full_name);
        setText("worker-job", worker.category_name);
        setText("worker-location", worker.location);
        setText("worker-phone", worker.phone);

        const serviceNameInput =
            document.getElementById("request-service-name");

        if (serviceNameInput) {
            serviceNameInput.value = worker.category_name || "";
        }

        setText(
            "worker-experience",
            `${worker.experience_years ?? 0} سنوات خبرة`
        );

        setText(
            "sidebar-experience",
            `${worker.experience_years ?? 0} سنوات`
        );

        setText(
            "worker-bio",
            worker.bio || "لا توجد نبذة متاحة حاليًا."
        );

        const workerImage = document.getElementById("worker-img");

        if (workerImage && worker.profile_image) {
            workerImage.src = resolveProjectAsset(
                worker.profile_image
            );
        }

        setupContactLinks(worker.phone);

        displayReviews(worker);

        return worker;
    }

    try {
        setupTabs();
        setupReviewForm();
        setupRequestForm();

        await loadWorkerDetails();

    } catch (error) {
        console.error("Worker details error:", error);

        showPageError(
            error.message || "حدث خطأ أثناء تحميل بيانات الفني."
        );
    }
});