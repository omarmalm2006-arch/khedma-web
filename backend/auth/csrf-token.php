document.addEventListener("DOMContentLoaded", async function () {

    const urlParams = new URLSearchParams(window.location.search);
    const workerId = urlParams.get("id");

    const API_BASE = "../../../backend/customer/";
    const AUTH_BASE = "../../../backend/auth/";

    const LOGIN_URL = "../login.html";

    const detailsContainer = document.querySelector(".worker-details-container");

    let csrfToken = null;

    function showPageError(message) {
        if (!detailsContainer) return;

        detailsContainer.textContent = "";

        const heading = document.createElement("h2");
        heading.textContent = message;

        detailsContainer.appendChild(heading);
    }

    function redirectToLogin() {
        const currentPage =
            window.location.pathname + window.location.search;

        window.location.href =
            `${LOGIN_URL}?redirect=${encodeURIComponent(currentPage)}`;
    }

    async function checkCustomerSession() {

        const response = await fetch(
            `${AUTH_BASE}check-session.php`,
            {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store"
            }
        );

        if (!response.ok) {
            redirectToLogin();
            return false;
        }

        const data = await response.json();

        if (!data.logged_in) {
            redirectToLogin();
            return false;
        }

        if (data.user_role !== "customer") {
            showPageError(
                "هذه الصفحة متاحة للعملاء فقط."
            );
            return false;
        }

        return true;
    }

    async function getCsrfToken() {

        const response = await fetch(
            `${AUTH_BASE}csrf-token.php`,
            {
                credentials: "same-origin",
                cache: "no-store"
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success || !data.csrf_token) {
            throw new Error("تعذر التحقق من أمان الطلب.");
        }

        csrfToken = data.csrf_token;
    }

    if (!workerId || !/^\d+$/.test(workerId) || Number(workerId) <= 0) {
        showPageError("رقم الفني غير صحيح.");
        return;
    }

    // التأكد من تسجيل دخول العميل قبل تحميل التفاصيل
    try {

        const isCustomer = await checkCustomerSession();

        if (!isCustomer) return;

        await getCsrfToken();

    } catch (error) {

        console.error(error);

        showPageError(
            "حدث خطأ أثناء التحقق من تسجيل الدخول. حاول مرة أخرى."
        );

        return;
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

            reviewerName.textContent =
                review.customer_name || "عميل";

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

    function displayPortfolio(images) {

        const portfolioList =
            document.getElementById("portfolio-list");

        if (!portfolioList) return;

        portfolioList.textContent = "";

        if (!Array.isArray(images) || images.length === 0) {

            const emptyMessage = document.createElement("p");

            emptyMessage.className = "empty-state";

            emptyMessage.textContent =
                "لا توجد أعمال معروضة حاليًا.";

            portfolioList.appendChild(emptyMessage);

            return;
        }

        images.forEach(function (item) {

            const imagePath = typeof item === "string"
                ? item
                : item.image_path;

            if (!imagePath) return;

            const imageWrapper = document.createElement("div");

            imageWrapper.className = "portfolio-item";

            const image = document.createElement("img");

            image.src = imagePath;

            image.alt = item.caption || "صورة من أعمال الفني";

            image.loading = "lazy";

            image.onerror = function () {
                imageWrapper.remove();
            };

            imageWrapper.appendChild(image);

            if (item.caption) {

                const caption = document.createElement("p");

                caption.textContent = item.caption;

                imageWrapper.appendChild(caption);
            }

            portfolioList.appendChild(imageWrapper);
        });

        if (!portfolioList.children.length) {

            const emptyMessage = document.createElement("p");

            emptyMessage.className = "empty-state";

            emptyMessage.textContent =
                "لا توجد أعمال معروضة حاليًا.";

            portfolioList.appendChild(emptyMessage);
        }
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

        const whatsappUrl =
            `https://wa.me/${whatsappNumber}`;

        if (whatsappLink) {
            whatsappLink.href = whatsappUrl;
        }

        if (sidebarWhatsappLink) {
            sidebarWhatsappLink.href = whatsappUrl;
        }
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

        const reviewForm =
            document.getElementById("add-review-form");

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

                message.textContent = "جاري إرسال التقييم...";

                const response = await fetch(
                    `${API_BASE}add-review.php`,
                    {
                        method: "POST",

                        headers: {
                            "Content-Type": "application/json",
                            "X-CSRF-Token": csrfToken
                        },

                        credentials: "same-origin",

                        body: JSON.stringify({

                            worker_id: workerId,

                            rating: Number(selectedRating.value),

                            comment: comment,

                            csrf_token: csrfToken

                        })
                    }
                );

                const data = await response.json();

                if (response.status === 401) {
                    redirectToLogin();
                    return;
                }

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

        if (response.status === 401) {
            redirectToLogin();
            return;
        }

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

        setText(
            "worker-experience",
            `${worker.experience_years ?? 0} سنوات خبرة`
        );

        setText(
            "sidebar-experience",
            `${worker.experience_years ?? 0} سنوات`
        );

        setText("worker-phone", worker.phone);

        setText(
            "worker-bio",
            worker.bio || "لا توجد نبذة متاحة حاليًا."
        );

        const workerImage =
            document.getElementById("worker-img");

        if (workerImage && worker.profile_image) {
            workerImage.src = worker.profile_image;
        }

        setupContactLinks(worker.phone);

        displayReviews(worker);

        displayPortfolio(worker.portfolio_images);

        return worker;
    }

    try {

        setupTabs();

        setupReviewForm();

        await loadWorkerDetails();

    } catch (error) {

        console.error("Worker details error:", error);

        showPageError(
            error.message || "حدث خطأ أثناء تحميل بيانات الفني."
        );

    }

});