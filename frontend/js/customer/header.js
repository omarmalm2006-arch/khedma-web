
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

        if (window.location.pathname.endsWith("/requests.html")) {
            headerContainer.querySelectorAll('a[href="index.html"]').forEach(link => link.href = "customer/index.html");
            headerContainer.querySelectorAll('a[href="search.html"]').forEach(link => link.href = "customer/search.html");
            headerContainer.querySelectorAll('a[href="../../pages/requests.html"]').forEach(link => link.href = "requests.html");
            headerContainer.querySelectorAll('a[href="../login.html"]').forEach(link => link.href = "login.html");
            const logo = headerContainer.querySelector(".logo img");
            if (logo) logo.src = "../assets/customer/icons/logo.svg";
        }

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
