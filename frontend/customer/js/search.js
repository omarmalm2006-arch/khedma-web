
document.addEventListener("DOMContentLoaded", function () {

    const searchInput = document.getElementById("search-keyword");
    const jobSelect = document.getElementById("job-select");
    const locationSelect = document.getElementById("location-select");
    const ratingSelect = document.getElementById("rating-select");
    const applyButton = document.getElementById("apply-filters-btn");
    const resetButton = document.getElementById("reset-filters");
    const workersList = document.getElementById("workers-list");
    const countNumber = document.getElementById("count-number");

    const API_URL = "../../backend/customer/search.php";

    if (
        !searchInput ||
        !jobSelect ||
        !locationSelect ||
        !ratingSelect ||
        !applyButton ||
        !resetButton ||
        !workersList ||
        !countNumber
    ) {
        console.error("Search page: one or more required HTML elements are missing.");
        return;
    }

    let availableCategories = [];
    let availableLocations = [];

    const urlParams = new URLSearchParams(window.location.search);

    const selectedService = urlParams.get("service");
    const initialSearch = urlParams.get("search");

    // Load the name from the URL into the search input.
    if (initialSearch) {
        searchInput.value = initialSearch;
    }

    // Display a message.
    function showMessage(message) {
        workersList.textContent = "";

        const paragraph = document.createElement("p");
        paragraph.textContent = message;

        workersList.appendChild(paragraph);

        countNumber.textContent = "0";
    }

    // Load categories into the dropdown.
    function loadCategories() {
        availableCategories.forEach(category => {
            const option = document.createElement("option");

            option.value = category.id;
            option.textContent = category.name;

            jobSelect.appendChild(option);
        });
    }

    // Load locations into the dropdown.
    function loadLocations() {
        availableLocations.forEach(location => {
            const option = document.createElement("option");

            option.value = location;
            option.textContent = location;

            locationSelect.appendChild(option);
        });
    }

    // Normalize Arabic text to make category matching easier.
    function normalizeArabic(text) {
        return String(text || "")
            .trim()
            .toLocaleLowerCase("ar")
            .replace(/[أإآ]/g, "ا")
            .replace(/ة/g, "ه")
            .replace(/ى/g, "ي");
    }

    // Map homepage service slugs to backend category names.
    function selectServiceFromUrl() {

        if (!selectedService) {
            return false;
        }

        const serviceAliases = {

            plumbing: [
                "سباكه",
                "سباك",
                "السباكه"
            ],

            electrical: [
                "كهرباء",
                "كهربائي",
                "الكهرباء"
            ],

            carpentry: [
                "نجاره",
                "نجار",
                "النجاره"
            ],

            painting: [
                "نقاشه",
                "نقاش",
                "دهانات",
                "الدهانات"
            ],

            "air-conditioning": [
                "تكييف",
                "تكييفات",
                "التكييف"
            ],

            "appliance-repair": [
                "صيانه الاجهزه المنزليه",
                "صيانه اجهزه منزليه",
                "صيانه الاجهزه"
            ]

        };

        const aliases = serviceAliases[selectedService];

        if (!aliases) {
            return false;
        }

        const normalizedAliases = aliases.map(normalizeArabic);

        const matchedCategory = availableCategories.find(category => {
            const categoryName = normalizeArabic(category.name);

            return normalizedAliases.includes(categoryName);
        });

        if (matchedCategory) {
            jobSelect.value = String(matchedCategory.id);
            return jobSelect.value !== "all";
        }

        return false;
    }

    // Request workers from the backend.
    async function requestWorkers() {

        const params = new URLSearchParams();

        const search = searchInput.value.trim();
        const categoryId = jobSelect.value;
        const location = locationSelect.value;
        const minRating = ratingSelect.value;

        // Search by worker name only.
        if (search) {
            params.append("search", search);
        }

        // Filter by profession.
        if (categoryId !== "all") {
            params.append("category_id", categoryId);
        }

        // Filter by location.
        if (location !== "all") {
            params.append("location", location);
        }

        // Filter by minimum rating.
        if (minRating !== "0") {
            params.append("min_rating", minRating);
        }

        const response = await fetch(`${API_URL}?${params.toString()}`, {
            credentials: "same-origin",
            cache: "no-store"
        });

        if (response.status === 401) {
            window.location.replace("../login.html");
            return null;
        }

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "حدث خطأ أثناء تحميل الفنيين.");
        }

        return data;
    }

    // Create worker rating display.
    function createRatingDisplay(worker) {

        const ratingContainer = document.createElement("div");
        ratingContainer.className = "worker-rating";

        const rating = Number(worker.average_rating) || 0;
        const reviewsCount = Number(worker.reviews_count) || 0;

        const stars = document.createElement("span");
        stars.className = "rating-stars";

        const roundedRating = Math.round(rating);

        stars.textContent = "★".repeat(roundedRating) +
            "☆".repeat(5 - roundedRating);

        const ratingText = document.createElement("span");
        ratingText.className = "rating-text";

        ratingText.textContent = reviewsCount > 0
            ? `${rating.toFixed(1)} (${reviewsCount} تقييم)`
            : "لا توجد تقييمات";

        ratingContainer.append(stars, ratingText);

        return ratingContainer;
    }

    // Create worker card.
    function createWorkerCard(worker) {

        const card = document.createElement("article");
        card.className = "search-worker-card";

        // Card body.
        const cardBody = document.createElement("div");
        cardBody.className = "card-body";

        // Worker image.
        if (worker.profile_image) {

            const image = document.createElement("img");

            image.src = worker.profile_image;
            image.alt = worker.full_name || "صورة الفني";

            image.onerror = function () {
                image.style.display = "none";
            };

            cardBody.appendChild(image);
        }

        // Worker information.
        const cardInfo = document.createElement("div");
        cardInfo.className = "card-info";

        const workerName = document.createElement("h3");
        workerName.textContent = worker.full_name || "اسم غير متاح";

        const workerJob = document.createElement("p");
        workerJob.className = "job-title";
        workerJob.textContent = worker.category_name || "المهنة غير محددة";

        const workerLocation = document.createElement("p");
        workerLocation.className = "location-text";

        const locationIcon = document.createElement("i");
        locationIcon.className = "fa-solid fa-location-dot";

        workerLocation.appendChild(locationIcon);
        workerLocation.append(" " + (worker.location || "غير محدد"));

        const ratingDisplay = createRatingDisplay(worker);

        cardInfo.append(
            workerName,
            workerJob,
            workerLocation,
            ratingDisplay
        );

        cardBody.appendChild(cardInfo);

        // Card footer.
        const cardFooter = document.createElement("div");
        cardFooter.className = "card-footer";

        const detailsLink = document.createElement("a");

        detailsLink.className = "view-profile-btn";
        detailsLink.textContent = "عرض الملف";

        detailsLink.href =
            `worker-details.html?id=${encodeURIComponent(worker.id)}`;

        cardFooter.appendChild(detailsLink);

        card.append(
            cardBody,
            cardFooter
        );

        return card;
    }

    // Display workers.
    function displayWorkers(workers) {

        workersList.textContent = "";

        const safeWorkers = Array.isArray(workers)
            ? workers
            : [];

        countNumber.textContent = String(safeWorkers.length);

        if (safeWorkers.length === 0) {
            showMessage("لا يوجد فنيون مطابقون لبحثك حاليًا.");
            return;
        }

        safeWorkers.forEach(worker => {
            workersList.appendChild(createWorkerCard(worker));
        });
    }

    // Load workers.
    async function loadWorkers() {

        workersList.textContent = "";

        const loadingMessage = document.createElement("p");
        loadingMessage.textContent = "جاري تحميل الفنيين...";

        workersList.appendChild(loadingMessage);

        try {

            const data = await requestWorkers();

            if (!data) {
                return;
            }

            displayWorkers(data.workers);

        } catch (error) {

            console.error("Search error:", error);

            showMessage(
                "تعذر تحميل الفنيين. تأكد من الاتصال بالخادم وحاول مرة أخرى."
            );

        }
    }

    // Initialize search page.
    async function initializeSearchPage() {

        try {

            const initialData = await requestWorkers();

            if (!initialData) {
                return;
            }

            availableCategories =
                initialData.filters?.categories || [];

            availableLocations =
                initialData.filters?.locations || [];

            loadCategories();
            loadLocations();

            const shouldReload = selectServiceFromUrl();

            if (selectedService) {

                if (shouldReload) {
                    await loadWorkers();
                } else {
                    showMessage("الفئة المطلوبة غير متاحة حاليًا.");
                }

            } else {

                displayWorkers(initialData.workers);

            }

        } catch (error) {

            console.error("Search initialization error:", error);

            showMessage(
                "تعذر تحميل بيانات البحث. تأكد من الاتصال بالخادم وحاول مرة أخرى."
            );

        }
    }

    // Apply filters.
    applyButton.addEventListener("click", loadWorkers);

    // Search when pressing Enter.
    searchInput.addEventListener("keydown", function (event) {

        if (event.key === "Enter") {
            loadWorkers();
        }

    });

    // Apply category filter.
    jobSelect.addEventListener("change", loadWorkers);

    // Apply location filter.
    locationSelect.addEventListener("change", loadWorkers);

    // Apply rating filter.
    ratingSelect.addEventListener("change", loadWorkers);

    // Reset filters.
    resetButton.addEventListener("click", function () {

        searchInput.value = "";
        jobSelect.value = "all";
        locationSelect.value = "all";
        ratingSelect.value = "0";

        loadWorkers();

    });

    // Start page.
    initializeSearchPage();

});
