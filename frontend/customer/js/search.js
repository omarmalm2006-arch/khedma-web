document.addEventListener("DOMContentLoaded", function () {

    const searchInput = document.getElementById("search-keyword");
    const jobSelect = document.getElementById("job-select");
    const locationSelect = document.getElementById("location-select");
    const sortSelect = document.getElementById("sort-select");
    const applyButton = document.getElementById("apply-filters-btn");
    const resetButton = document.getElementById("reset-filters");
    const workersList = document.getElementById("workers-list");
    const countNumber = document.getElementById("count-number");

    const API_URL = "../../backend/customer/search.php";

    if (
        !searchInput ||
        !jobSelect ||
        !locationSelect ||
        !sortSelect ||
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

    // Map homepage service links to backend category names.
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

            electricity: [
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

            "home-appliance-maintenance": [
                "صيانه الاجهزه المنزليه",
                "صيانه اجهزه منزليه",
                "صيانه الاجهزه",
                "صيانه عامه"
            ]

        };

        const aliases = serviceAliases[selectedService];

        // The service key is not recognized.
        if (!aliases) {
            return false;
        }

        const normalizedAliases = aliases.map(normalizeArabic);

        // First, try an exact category-name match.
        let matchedCategory = availableCategories.find(category => {
            const categoryName = normalizeArabic(category.name);

            return normalizedAliases.includes(categoryName);
        });

        // If no exact match, try a controlled partial match.
        if (!matchedCategory) {

            matchedCategory = availableCategories.find(category => {

                const categoryName = normalizeArabic(category.name);

                if (!categoryName || categoryName.length < 3) {
                    return false;
                }

                return normalizedAliases.some(alias => {

                    return categoryName.includes(alias) ||
                        (alias.length >= 4 && alias.includes(categoryName));

                });

            });

        }

        // Select the matching category ID.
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

        // Search by worker name only.
        if (search) {
            params.append("search", search);
        }

        // Filter by category.
        if (categoryId !== "all") {
            params.append("category_id", categoryId);
        }

        // Filter by location.
        if (location !== "all") {
            params.append("location", location);
        }

        // Sorting.
        params.append("sort", sortSelect.value);

        const response = await fetch(`${API_URL}?${params.toString()}`);
        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "حدث خطأ أثناء تحميل الفنيين.");
        }

        return data;
    }

    // Create worker card.
    function createWorkerCard(worker) {

        const card = document.createElement("article");
        card.className = "search-worker-card";

        // Card top.
        const cardTop = document.createElement("div");
        cardTop.className = "card-top";

        const priceTag = document.createElement("span");
        priceTag.className = "price-tag";
        priceTag.append("يبدأ من ");

        const price = document.createElement("strong");

        price.textContent =
            worker.starting_price !== null &&
            worker.starting_price !== undefined &&
            worker.starting_price !== ""
                ? `${worker.starting_price} ج.م`
                : "غير محدد";

        priceTag.appendChild(price);
        cardTop.appendChild(priceTag);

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

        workerLocation.append(
            " " + (worker.location || "غير محدد")
        );

        cardInfo.append(
            workerName,
            workerJob,
            workerLocation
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
            cardTop,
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

            // Get filters and workers from backend.
            const initialData = await requestWorkers();

            availableCategories =
                initialData.filters?.categories || [];

            availableLocations =
                initialData.filters?.locations || [];

            // Load dropdown options.
            loadCategories();
            loadLocations();

            // Select service from homepage URL.
            const shouldReload = selectServiceFromUrl();

            if (selectedService) {

                if (shouldReload) {

                    // Load workers for the selected category.
                    await loadWorkers();

                } else {

                    // Do not search the service name as a worker name.
                    showMessage("الفئة المطلوبة غير متاحة حاليًا.");

                }

            } else {

                // Normal search page.
                displayWorkers(initialData.workers);

            }

        } catch (error) {

            console.error("Search initialization error:", error);

            showMessage(
                "تعذر تحميل بيانات البحث. تأكد من الاتصال بالخادم وحاول مرة أخرى."
            );

        }
    }

    // Apply filters button.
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

    // Apply sorting.
    sortSelect.addEventListener("change", loadWorkers);

    // Reset filters.
    resetButton.addEventListener("click", function () {

        searchInput.value = "";
        jobSelect.value = "all";
        locationSelect.value = "all";
        sortSelect.value = "newest";

        loadWorkers();

    });

    // Start page.
    initializeSearchPage();

});