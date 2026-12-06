
document.addEventListener("DOMContentLoaded", async function () {

    const urlParams = new URLSearchParams(window.location.search);
    const workerId = urlParams.get("id");

    if (!workerId || !/^\d+$/.test(workerId)) {
        document.querySelector(".worker-details-container").innerHTML =
            "<h2>رقم الفني غير صحيح.</h2>";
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

    // Display worker reviews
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

        reviewsList.innerHTML = "";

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

            reviewCard.append(reviewerName, rating, comment);

            reviewsList.appendChild(reviewCard);

        });
    }

    try {

        const response = await fetch(
            `../../backend/customer/worker-details.php?id=${encodeURIComponent(workerId)}`
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.message || "تعذر تحميل بيانات الفني."
            );
        }

        const worker = data.worker;

        document.title =
            `خدمة | تفاصيل الفني ${worker.full_name}`;

        setText("worker-name", worker.full_name);
        setText("breadcrumb-name", worker.full_name);
        setText("worker-job", worker.category_name);
        setText("worker-location", worker.location);

        setText(
            "worker-experience",
            worker.experience_years + " سنوات خبرة"
        );

        setText(
            "sidebar-experience",
            worker.experience_years + " سنوات"
        );

        setText(
            "worker-bio",
            worker.bio || "لا توجد نبذة متاحة حاليًا."
        );

        const workerImage = document.getElementById("worker-img");

        if (workerImage && worker.profile_image) {
            workerImage.src = worker.profile_image;
        }

        displayReviews(worker);

        // Add Review
        const reviewForm = document.getElementById("add-review-form");

        if (reviewForm) {

            reviewForm.addEventListener("submit", async function (event) {

                event.preventDefault();

                const message =
                    document.getElementById("review-form-message");

                const submitButton =
                    document.getElementById("submit-review-btn");

                const selectedRating = reviewForm.querySelector(
                    'input[name="rating"]:checked'
                );

                const comment =
                    document.getElementById("review-comment").value.trim();

                if (!selectedRating) {
                    message.textContent = "Please select a rating.";
                    return;
                }

                try {

                    submitButton.disabled = true;

                    message.textContent = "Submitting review...";

                    const response = await fetch(
                        "../../backend/customer/add-review.php",
                        {
                            method: "POST",

                            headers: {
                                "Content-Type": "application/json"
                            },

                            credentials: "same-origin",

                            body: JSON.stringify({
                                worker_id: workerId,
                                rating: Number(selectedRating.value),
                                comment: comment
                            })
                        }
                    );

                    const data = await response.json();

                    if (!response.ok || !data.success) {
                        throw new Error(
                            data.message || "Failed to submit review."
                        );
                    }

                    message.textContent = data.message;

                    reviewForm.reset();

                    window.location.reload();

                } catch (error) {

                    message.textContent = error.message;

                } finally {

                    submitButton.disabled = false;

                }

            });

        }

    } catch (error) {

        console.error("Worker details error:", error);

        document.querySelector(".worker-details-container").innerHTML =
            `<h2>${error.message}</h2>`;

    }

});
