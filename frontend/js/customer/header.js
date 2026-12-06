
document.addEventListener("DOMContentLoaded", async function () {

    const headerContainer = document.getElementById("header-container");

    if (!headerContainer) return;

    try {
        const headerUrl = headerContainer.dataset.headerUrl || "header.html";
        const response = await fetch(headerUrl);

        if (!response.ok) {
            throw new Error("Failed to load header");
        }

        const headerHTML = await response.text();

        headerContainer.innerHTML = headerHTML;

        const currentPage = window.location.pathname.split("/").pop();

        const navLinks = headerContainer.querySelectorAll(".nav-links a");

        navLinks.forEach(link => {
            link.classList.remove("active");

            if (link.dataset.page === currentPage) {
                link.classList.add("active");
            }
        });

    } catch (error) {
        console.error("Error loading header:", error);
    }

});
