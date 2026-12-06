
document.addEventListener("DOMContentLoaded", () => {
    const API_BASE = "../../../backend/customer/";

    const params = new URLSearchParams(window.location.search);
    const workerId = params.get("id");

    const detailsContainer = document.querySelector(
        ".worker-details-container"
    );

    // Resolve image paths
    function resolveProjectAsset(path) {
        if (!path) {
            return "../../assets/images/default-avatar.png";
        }

        if (
            path.startsWith("http://") ||
            path.startsWith("https://") ||
            path.startsWith("data:")
        ) {
            return path;
        }

        if (path.startsWith("../../") || path.startsWith("../")) {
            return path;
        }

        return `../../../${path.replace(/^\/+/, "")}`;
    }

    // Display page error
    function showPageError(message) {
        if (!detailsContainer) return;

        detailsContainer.innerHTML = `
            <div class="page-error">
                <i class="fa-solid fa-circle-exclamation"></i>
                <p>${message}</p>
            </div>
        `;
    }

    // Safely update element text
    function setText(id, value, fallback = "Not available") {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = value || fallback;
        }
    }

    // Render rating stars
    function renderStars(rating) {
        const value = Math.max(
            0,
            Math.min(5, Number(rating) || 0)
        );

        const fullStars = Math.floor(value);
        const hasHalfStar = value - fullStars >= 0.5;

        let stars = "";

        for (let i = 0; i < 5; i++) {
            if (i < fullStars) {
                stars += '<i class="fa-solid fa-star"></i>';
            } else if (i === fullStars && hasHalfStar) {
                stars += '<i class="fa-solid fa-star-half-stroke"></i>';
            } else {
                stars += '<i class="fa-regular fa-star"></i>';
            }
        }

        return stars;
    }

    // Display worker reviews and ratings
    function displayReviews(worker) {
        const averageRating = Number(worker.average_rating ?? worker.rating ?? 0);
        const reviewsCount = Number(worker.reviews_count ?? 0);

        const ratingValue = document.getElementById("average-rating");
        const ratingStars = document.getElementById("rating-stars");
        const reviewsCountElement = document.getElementById("reviews-count");

        if (ratingValue) {
            ratingValue.textContent = averageRating.toFixed(1);
        }

        if (ratingStars) {
            ratingStars.innerHTML = renderStars(averageRating);
        }

        if (reviewsCountElement) {
            reviewsCountElement.textContent = reviewsCount;
        }

        const reviewsList = document.getElementById("reviews-list");

        if (!reviewsList) return;

        const reviews = worker.reviews || [];

        if (reviews.length === 0) {
            reviewsList.innerHTML = `
                <div class="empty-reviews">
                    <p>No reviews yet.</p>
                </div>
            `;
            return;
        }

        reviewsList.innerHTML = reviews.map(review => {
            const reviewerName =
                review.customer_name ||
                review.user_name ||
                "Customer";

            const rating = Number(review.rating) || 0;

            const comment = review.comment || "";

            return `
                <div class="review-card">
                    <div class="review-header">
                        <div class="reviewer-info">
                            <h4>${escapeHTML(reviewerName)}</h4>
                        </div>

                        <div class="review-rating">
                            ${renderStars(rating)}
                        </div>
                    </div>

                    <p class="review-comment">
                        ${escapeHTML(comment)}
                    </p>
                </div>
            `;
        }).join("");
    }

    // Prevent HTML injection in displayed text
    function escapeHTML(value) {
        const element = document.createElement("div");
        element.textContent = value ?? "";
        return element.innerHTML;
    }

    // Display worker information
    function displayWorker(worker) {
        setText("worker-name", worker.name);
        setText("breadcrumb-name", worker.name);
        setText("worker-job", worker.profession);
        setText("worker-location", worker.area);
        setText("worker-experience", worker.experience);
        setText("sidebar-experience", worker.experience);
        setText("worker-bio", worker.bio);

        const workerImage = document.getElementById("worker-img");

        if (workerImage) {
            workerImage.src = resolveProjectAsset(
                worker.profile_image || worker.avatar || worker.image
            );

            workerImage.alt = worker.name || "Worker";

            workerImage.onerror = () => {
                workerImage.onerror = null;
                workerImage.src = "../../assets/images/default-avatar.png";
            };
        }

        displayReviews(worker);
    }

    // Setup About and Reviews tabs
    function setupTabs() {
        const tabs = document.querySelectorAll(".tab-btn");
        const panels = document.querySelectorAll(".tab-panel");

        tabs.forEach(tab => {
            tab.addEventListener("click", () => {
                const target = tab.dataset.tab;

                tabs.forEach(item => {
                    item.classList.remove("active");
                });

                panels.forEach(panel => {
                    panel.classList.remove("active");
                });

                tab.classList.add("active");

                const targetPanel = document.getElementById(
                    `${target}-panel`
                );

                if (targetPanel) {
                    targetPanel.classList.add("active");
                }
            });
        });
    }

    // Setup review form
    function setupReviewForm() {
        const reviewForm = document.getElementById("add-review-form");

        if (!reviewForm) return;

        reviewForm.addEventListener("submit", async event => {
            event.preventDefault();

            const commentInput = document.getElementById("review-comment");
            const submitButton = document.getElementById("submit-review-btn");

            const ratingInput = reviewForm.querySelector(
                'input[name="rating"]:checked'
            );

            const comment = commentInput?.value.trim();

            if (!ratingInput) {
                alert("Please select a rating.");
                return;
            }

            if (!comment) {
                alert("Please write your review.");
                return;
            }

            const originalButtonText = submitButton?.textContent;

            if (submitButton) {
                submitButton.disabled = true;
                submitButton.textContent = "Submitting...";
            }

            try {
                const response = await fetch(
                    `${API_BASE}add-review.php`,
                    {
                        method: "POST",
                        credentials: "same-origin",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            worker_id: Number(workerId),
                            rating: Number(ratingInput.value),
                            comment: comment
                        })
                    }
                );

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || "Failed to submit review."
                    );
                }

                alert("Your review has been submitted successfully.");

                reviewForm.reset();

                await loadWorkerDetails();

            } catch (error) {
                console.error("Review error:", error);

                alert(error.message || "Something went wrong.");

            } finally {
                if (submitButton) {
                    submitButton.disabled = false;
                    submitButton.textContent =
                        originalButtonText || "Submit Review";
                }
            }
        });
    }

    // Load worker details from backend
    async function loadWorkerDetails() {
        try {
            const response = await fetch(
                `${API_BASE}worker-details.php?id=${encodeURIComponent(workerId)}`,
                {
                    method: "GET",
                    credentials: "same-origin"
                }
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Failed to load worker details."
                );
            }

            if (!result.worker) {
                throw new Error("Worker information not found.");
            }

            displayWorker(result.worker);

        } catch (error) {
            console.error("Worker details error:", error);

            showPageError(
                error.message || "Unable to load worker details."
            );
        }
    }

    // Validate worker ID
    if (!workerId || !/^\d+$/.test(workerId) || Number(workerId) <= 0) {
        showPageError("Invalid worker ID.");
        return;
    }

    setupTabs();
    setupReviewForm();

    loadWorkerDetails();
});
