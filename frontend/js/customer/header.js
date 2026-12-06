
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

        // Resolve links and images from the header file's location, even when
        // the shared header is embedded on a page in a different directory.
        const headerBase = new URL(headerUrl, document.baseURI);
        headerContainer.querySelectorAll("[href], [src]").forEach((element) => {
            for (const attribute of ["href", "src"]) {
                const value = element.getAttribute(attribute);
                if (!value || /^(#|[a-z][a-z\d+.-]*:|\/\/)/i.test(value)) continue;
                element.setAttribute(attribute, new URL(value, headerBase).href);
            }
        });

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
